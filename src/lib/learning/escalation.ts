import type { AttemptRecord, ReviewStateRecord } from "@/lib/types";

export interface EscalationConfig {
  stage1_fail_count: number;
  stage1_rolling_window: number;
  stage1_variant_count: number;
  stage2_pass_threshold: number;
}

export const DEFAULT_ESCALATION_CONFIG: EscalationConfig = {
  stage1_fail_count: 3,
  stage1_rolling_window: 5,
  stage1_variant_count: 4,
  stage2_pass_threshold: 0.5,
};

export type EscalationDecision =
  | { stage: 0; action: "none"; reason: string }
  | {
      stage: 1;
      action: "serve_fresh_variants";
      variantCount: number;
      reason: string;
    }
  | {
      stage: 2;
      action: "test_principles_and_y7_prereqs";
      unverifiedY7PrereqTopicIds: string[];
      reason: string;
    }
  | {
      stage: 3;
      action: "raise_flag_and_pause";
      reason: string;
      recurringMisconceptions: string[];
    };

/**
 * Evaluates the 3-stage closed-loop Escalation Ladder (PRD v0.3 Section 12.4).
 * Automatically excludes attempts tied to reported/quarantined questions
 * (`excluded_from_escalation === true`) and scaffolded worked examples.
 */
export function evaluateEscalation(params: {
  skillAttempts: AttemptRecord[];
  principleCheckFailed?: boolean;
  stage1VariantsCompleted?: boolean;
  stage1VariantAccuracy?: number;
  unverifiedY7PrereqTopicIds?: string[];
  config?: Partial<EscalationConfig>;
}): EscalationDecision {
  const cfg: EscalationConfig = {
    ...DEFAULT_ESCALATION_CONFIG,
    ...params.config,
  };

  // Filter out reported/quarantined questions and pure worked examples
  const eligible = params.skillAttempts
    .filter(
      (a) =>
        !a.excluded_from_escalation &&
        a.activity_type !== "worked_example" &&
        a.activity_type !== "faded_example"
    )
    .sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );

  const recentWindow = eligible.slice(0, cfg.stage1_rolling_window);
  const recentFails = recentWindow.filter((a) => !a.correct);

  const misconceptionCounts = new Map<string, number>();
  for (const fail of recentFails) {
    if (fail.misconception_tag) {
      misconceptionCounts.set(
        fail.misconception_tag,
        (misconceptionCounts.get(fail.misconception_tag) ?? 0) + 1
      );
    }
  }
  const recurringMisconceptions = [...misconceptionCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([tag]) => tag);

  // Stage 3: Principle failed OR persistent failure after principles checked
  if (params.principleCheckFailed) {
    return {
      stage: 3,
      action: "raise_flag_and_pause",
      reason:
        "Linked prerequisite principle check failed—flagging for a quick 5-minute chat and auto-pausing this skill.",
      recurringMisconceptions,
    };
  }

  // Stage 2: After Stage 1 fresh variants, accuracy is still under threshold
  if (
    params.stage1VariantsCompleted &&
    params.stage1VariantAccuracy !== undefined &&
    params.stage1VariantAccuracy < cfg.stage2_pass_threshold
  ) {
    return {
      stage: 2,
      action: "test_principles_and_y7_prereqs",
      unverifiedY7PrereqTopicIds: params.unverifiedY7PrereqTopicIds ?? [],
      reason:
        "Accuracy stayed below 50% on fresh variants—checking linked principles and any unverified Year 7 prerequisites.",
    };
  }

  // Stage 1: Repeated failures in rolling window
  if (recentFails.length >= cfg.stage1_fail_count) {
    return {
      stage: 1,
      action: "serve_fresh_variants",
      variantCount: cfg.stage1_variant_count,
      reason: `${recentFails.length} missed attempts in the last ${recentWindow.length} tries—serving ${cfg.stage1_variant_count} fresh practice variants.`,
    };
  }

  return {
    stage: 0,
    action: "none",
    reason: "Within normal learning range.",
  };
}

export interface FlagRecord {
  id: string;
  student_id: string;
  skill_id: string;
  stage: 1 | 2 | 3;
  raised_by: "system" | "student";
  status: "open" | "resolved";
  resolution_type?: "parent" | "student_self_retry";
  resolved_by?: string | null;
  resolved_at?: string | null;
}

/**
 * Resolves an open flag—either by a Parent clicking Resolve OR by the Student
 * clicking "I think I get it now". Both re-enter the skill via a worked/faded example.
 */
export function resolveEscalationFlag(params: {
  flag: FlagRecord;
  reviewState: ReviewStateRecord;
  resolutionType: "parent" | "student_self_retry";
  resolvedByUserId: string;
  now?: Date;
}): {
  updatedFlag: FlagRecord;
  updatedReviewState: ReviewStateRecord;
  reentryActivity: "worked_example";
} {
  const now = params.now ?? new Date();
  return {
    updatedFlag: {
      ...params.flag,
      status: "resolved",
      resolution_type: params.resolutionType,
      resolved_by: params.resolvedByUserId,
      resolved_at: now.toISOString(),
    },
    updatedReviewState: {
      ...params.reviewState,
      status: "active",
      due_date: now.toISOString(),
    },
    reentryActivity: "worked_example",
  };
}

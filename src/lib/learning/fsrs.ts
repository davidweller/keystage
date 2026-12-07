import {
  createEmptyCard,
  fsrs,
  generatorParameters,
  Rating,
  State,
  type Card,
  type Grade,
} from "ts-fsrs";
import type {
  ActivityType,
  ConfidenceLevel,
  DifficultyTier,
  ReviewStateRecord,
} from "@/lib/types";

const DAY_MS = 24 * 60 * 60 * 1000;

export function createFsrsScheduler(targetRetention = 0.88) {
  return fsrs(
    generatorParameters({
      request_retention: targetRetention,
      maximum_interval: 365,
      enable_fuzz: true,
    })
  );
}

export function createInitialReviewState(params: {
  id: string;
  student_id: string;
  principle_id?: string | null;
  skill_id?: string | null;
  status?: "unverified" | "active" | "paused_flagged";
  now?: Date;
}): ReviewStateRecord {
  const now = params.now ?? new Date();
  const card = createEmptyCard(now);
  return {
    id: params.id,
    student_id: params.student_id,
    principle_id: params.principle_id ?? null,
    skill_id: params.skill_id ?? null,
    status: params.status ?? "active",
    difficulty_tier: 1,
    fsrs_state: card.state as 0 | 1 | 2 | 3,
    stability: card.stability,
    difficulty: card.difficulty,
    reps: card.reps,
    lapses: card.lapses,
    elapsed_days: card.elapsed_days,
    scheduled_days: card.scheduled_days,
    learning_steps: card.learning_steps,
    due_date: card.due.toISOString(),
    last_review: null,
  };
}

export function recordToFsrsCard(rec: ReviewStateRecord): Card {
  return {
    due: new Date(rec.due_date),
    stability: rec.stability,
    difficulty: rec.difficulty,
    elapsed_days: rec.elapsed_days,
    scheduled_days: rec.scheduled_days,
    reps: rec.reps,
    lapses: rec.lapses,
    learning_steps: rec.learning_steps,
    state: rec.fsrs_state as State,
    last_review: rec.last_review ? new Date(rec.last_review) : undefined,
  };
}

export function applyFsrsCardToRecord(
  rec: ReviewStateRecord,
  card: Card,
  overrides?: Partial<ReviewStateRecord>
): ReviewStateRecord {
  return {
    ...rec,
    fsrs_state: card.state as 0 | 1 | 2 | 3,
    stability: card.stability,
    difficulty: card.difficulty,
    reps: card.reps,
    lapses: card.lapses,
    elapsed_days: card.elapsed_days,
    scheduled_days: card.scheduled_days,
    learning_steps: card.learning_steps,
    due_date: card.due.toISOString(),
    last_review: card.last_review ? card.last_review.toISOString() : null,
    ...overrides,
  };
}

/**
 * Computes predicted recall probability R(t) in [0, 1] for an active item.
 */
export function computeRetrievability(
  rec: ReviewStateRecord,
  now = new Date(),
  targetRetention = 0.88
): number {
  if (rec.fsrs_state === State.New || rec.stability <= 0 || !rec.last_review) {
    return 1;
  }
  const scheduler = createFsrsScheduler(targetRetention);
  const card = recordToFsrsCard(rec);
  const r = scheduler.get_retrievability(card, now, false);
  return typeof r === "number" && Number.isFinite(r) ? r : 1;
}

export type CalibrationStatus = "calibrated" | "overconfident" | "underconfident";

export interface ReviewOutcomeInput {
  correct: boolean;
  activityType: ActivityType;
  hintsUsed?: number;
  timeTakenMs?: number;
  confidence?: ConfidenceLevel;
  now?: Date;
  targetRetention?: number;
}

export interface ReviewOutcomeResult {
  nextState: ReviewStateRecord;
  appliedGrade: Grade | null;
  modalityNote: string;
  calibration: CalibrationStatus;
  hypercorrectionTriggered: boolean;
}

/**
 * Modality-weighted FSRS update (PRD v0.3 Sections 5.2 & 12.3):
 * - Worked/faded examples advance New -> Learning without multi-day interval inflation.
 * - MCQ & hint-assisted answers cap stability growth (prevents illusory mastery).
 * - Self-rated confidence NEVER penalises FSRS intervals; powers calibration & hypercorrection.
 * - Updates procedural difficulty_tier (1..3) separately from FSRS timing.
 */
export function applyReviewOutcome(
  current: ReviewStateRecord,
  input: ReviewOutcomeInput
): ReviewOutcomeResult {
  const now = input.now ?? new Date();
  const hintsUsed = input.hintsUsed ?? 0;
  const timeTakenMs = input.timeTakenMs ?? 15_000;
  const isPrinciple = current.principle_id !== null;

  // Calibration & hypercorrection (decoupled from FSRS penalties)
  const hypercorrectionTriggered =
    !input.correct && input.confidence === "high";
  const calibration: CalibrationStatus = hypercorrectionTriggered
    ? "overconfident"
    : input.correct && input.confidence === "low"
      ? "underconfident"
      : "calibrated";

  // 1. Scaffolding activities (worked_example / faded_example) never inflate long-term intervals
  if (
    input.activityType === "worked_example" ||
    input.activityType === "faded_example"
  ) {
    if (current.fsrs_state === State.New && input.correct) {
      const nextDue = new Date(now.getTime() + 10 * 60 * 1000); // 10 minutes
      return {
        nextState: {
          ...current,
          status: "active",
          fsrs_state: State.Learning,
          stability: Math.max(current.stability, 0.5),
          due_date: nextDue.toISOString(),
          last_review: now.toISOString(),
        },
        appliedGrade: null,
        modalityNote:
          "Worked/faded scaffolding moved skill into Learning without inflating long-term review intervals.",
        calibration,
        hypercorrectionTriggered,
      };
    }

    return {
      nextState: {
        ...current,
        last_review: now.toISOString(),
      },
      appliedGrade: null,
      modalityNote:
        "Scaffolded practice logged—unassisted retrieval is required to extend FSRS stability.",
      calibration,
      hypercorrectionTriggered,
    };
  }

  // 2. Determine FSRS Grade from correctness, hints, modality, and objective response latency
  const fluentMs = isPrinciple ? 12_000 : 25_000;
  const slowMs = isPrinciple ? 30_000 : 50_000;

  let grade: Grade;
  let modalityNote = "Unassisted retrieval applied full FSRS update.";
  let dampenStability = false;

  if (!input.correct) {
    grade = Rating.Again;
    modalityNote = hypercorrectionTriggered
      ? "High-confidence miss: reset to Again and triggered hypercorrection feedback."
      : "Incorrect response scheduled for relearning.";
  } else if (hintsUsed > 0) {
    grade = Rating.Hard;
    dampenStability = true;
    modalityNote = `Hint-assisted (${hintsUsed} hint${hintsUsed > 1 ? "s" : ""}): capped at Hard so hints help without inflating mastery.`;
  } else if (input.activityType === "mcq") {
    grade = current.reps === 0 ? Rating.Hard : Rating.Good;
    dampenStability = true;
    modalityNote =
      "Recognition (MCQ) dampened stability growth compared to unassisted free response.";
  } else if (timeTakenMs > slowMs) {
    grade = Rating.Hard;
    modalityNote = "Correct but effortful latency: graded Hard.";
  } else if (timeTakenMs <= fluentMs && current.reps >= 2) {
    grade = Rating.Easy;
    modalityNote = "Fluent unassisted retrieval: graded Easy.";
  } else {
    grade = Rating.Good;
  }

  const scheduler = createFsrsScheduler(input.targetRetention ?? 0.88);
  const card = recordToFsrsCard(current);
  const outcome = scheduler.next(card, now, grade);
  const nextCard = { ...outcome.card };

  // Dampen stability gain for recognition/hinted answers
  if (dampenStability && input.correct && nextCard.stability > current.stability) {
    const gain = nextCard.stability - current.stability;
    const dampenedStability = current.stability + gain * 0.55;
    nextCard.stability = Math.max(0.5, dampenedStability);
    if (nextCard.scheduled_days > 2) {
      const reducedDays = Math.max(1, Math.round(nextCard.scheduled_days * 0.65));
      nextCard.scheduled_days = reducedDays;
      nextCard.due = new Date(now.getTime() + reducedDays * DAY_MS);
    }
  }

  // 3. Separate per-skill difficulty tiering (1..3) to target ~80–85% desirable difficulty
  let nextTier: DifficultyTier = current.difficulty_tier;
  if (!isPrinciple) {
    if (!input.correct || hintsUsed >= 2) {
      nextTier = Math.max(1, current.difficulty_tier - 1) as DifficultyTier;
    } else if (
      input.correct &&
      hintsUsed === 0 &&
      input.activityType !== "mcq" &&
      timeTakenMs <= slowMs &&
      current.reps >= 1
    ) {
      nextTier = Math.min(3, current.difficulty_tier + 1) as DifficultyTier;
    }
  }

  return {
    nextState: applyFsrsCardToRecord(current, nextCard, {
      status: current.status === "unverified" ? "active" : current.status,
      difficulty_tier: nextTier,
    }),
    appliedGrade: grade,
    modalityNote,
    calibration,
    hypercorrectionTriggered,
  };
}

/**
 * Test Out diagnostic pass (PRD v0.3 Section 5.1):
 * Moves a node to Strong with MODERATE initial stability (12 days, within 10–14 day window)
 * so FSRS verifies retention once rather than risking false-positive long-term mastery.
 */
export function applyTestOutPass(
  current: ReviewStateRecord,
  now = new Date(),
  initialStabilityDays = 12
): ReviewStateRecord {
  const clampedDays = Math.min(14, Math.max(10, initialStabilityDays));
  const due = new Date(now.getTime() + clampedDays * DAY_MS);
  return {
    ...current,
    status: "active",
    difficulty_tier: Math.max(current.difficulty_tier, 2) as DifficultyTier,
    fsrs_state: State.Review,
    stability: clampedDays,
    difficulty: current.difficulty > 0 ? current.difficulty : 4.5,
    reps: Math.max(current.reps, 1),
    elapsed_days: 0,
    scheduled_days: clampedDays,
    learning_steps: 0,
    due_date: due.toISOString(),
    last_review: now.toISOString(),
  };
}

/**
 * Implicit Prerequisite Credit (PRD v0.3 Section 5.2 & 12.3):
 * When an advanced dependent skill is passed unassisted, prerequisite items receive:
 * - Silent verification if previously `unverified` (e.g. Year 7 prerequisite)
 * - Fractional stability credit (+15%) if already `active` in Review state
 */
export function applyImplicitPrerequisiteCredit(
  prereq: ReviewStateRecord,
  now = new Date()
): { updated: ReviewStateRecord; silentlyVerified: boolean } {
  if (prereq.status === "paused_flagged") {
    return { updated: prereq, silentlyVerified: false };
  }

  if (prereq.status === "unverified") {
    const initialDays = 10;
    return {
      updated: {
        ...prereq,
        status: "active",
        fsrs_state: State.Review,
        stability: initialDays,
        difficulty: 4.5,
        reps: Math.max(prereq.reps, 1),
        scheduled_days: initialDays,
        due_date: new Date(now.getTime() + initialDays * DAY_MS).toISOString(),
        last_review: now.toISOString(),
      },
      silentlyVerified: true,
    };
  }

  if (prereq.fsrs_state === State.Review && prereq.stability > 0) {
    const boostedStability = Number((prereq.stability * 1.15).toFixed(2));
    const bonusDays = Math.max(1, Math.round(prereq.stability * 0.15));
    const baseTime = Math.max(now.getTime(), new Date(prereq.due_date).getTime());
    return {
      updated: {
        ...prereq,
        stability: boostedStability,
        due_date: new Date(baseTime + bonusDays * DAY_MS).toISOString(),
        last_review: now.toISOString(),
      },
      silentlyVerified: false,
    };
  }

  return { updated: prereq, silentlyVerified: false };
}

/**
 * Determines whether an activity is permitted for a given review item.
 * Enforces PRD rule: Timed Fluency Sprints are strictly restricted to
 * declarative `principles` and already-Strong procedural `skills`.
 */
export function isActivityAllowedForItem(
  activity: ActivityType,
  item: ReviewStateRecord,
  now = new Date()
): { allowed: boolean; reason?: string } {
  if (activity !== "fluency_sprint") return { allowed: true };

  if (item.principle_id !== null) return { allowed: true };

  const retrievability = computeRetrievability(item, now);
  const isStrong =
    item.status === "active" &&
    item.fsrs_state === State.Review &&
    item.stability >= 10 &&
    retrievability >= 0.85;

  if (!isStrong) {
    return {
      allowed: false,
      reason:
        "Timed Fluency Sprints are unlocked for Principles and Strong skills so learning new methods stays stress-free.",
    };
  }

  return { allowed: true };
}

export interface SessionQueueItem {
  reviewState: ReviewStateRecord;
  topicId: string;
  retrievability: number;
  isRescueMission: boolean;
  estimatedMinutes: number;
  interleaveReason: "rescue" | "due_review" | "confusable_interleave" | "blocked_new";
}

export interface SessionQueueResult {
  forcedRescue: SessionQueueItem | null;
  optionalRescues: SessionQueueItem[];
  queue: SessionQueueItem[];
  totalEstimatedMinutes: number;
}

/**
 * Builds a daily session queue respecting:
 * - Daily time budget (minutes, not item count)
 * - Rescue Mission cap: at most 1 forced rescue per session
 * - Blocked-to-interleaved progression: prioritises `confusable_with` links for Review items
 */
export function buildSessionQueue(params: {
  items: Array<{ reviewState: ReviewStateRecord; topicId: string }>;
  confusableTopicMap?: Record<string, string[]>;
  dailyTimeBudgetMins?: number;
  rescueRecallThreshold?: number;
  rescueAlreadyCompletedInSession?: boolean;
  holidayMode?: boolean;
  now?: Date;
}): SessionQueueResult {
  const now = params.now ?? new Date();
  const baseBudget = params.dailyTimeBudgetMins ?? 15;
  const holidayMode = Boolean(params.holidayMode);
  const budget = holidayMode ? Math.max(5, Math.round(baseBudget * 0.5)) : baseBudget;
  const rescueThreshold = params.rescueRecallThreshold ?? 0.7;
  const confusableMap = params.confusableTopicMap ?? {};

  const activeItems = params.items.filter(
    (entry) => entry.reviewState.status === "active"
  );

  const enriched: SessionQueueItem[] = activeItems.map(({ reviewState, topicId }) => {
    const retrievability = computeRetrievability(reviewState, now);
    const isDue = new Date(reviewState.due_date).getTime() <= now.getTime();
    const isRescue =
      reviewState.fsrs_state === State.Review &&
      isDue &&
      retrievability < rescueThreshold;
    const estimatedMinutes = reviewState.principle_id ? 0.5 : 1.5;

    return {
      reviewState,
      topicId,
      retrievability,
      isRescueMission: isRescue,
      estimatedMinutes,
      interleaveReason: isRescue
        ? "rescue"
        : reviewState.fsrs_state === State.New ||
            reviewState.fsrs_state === State.Learning
          ? "blocked_new"
          : "due_review",
    };
  });

  // 1. Rescue missions: sort most overdue first, cap forced rescues at 1 per session
  const rescues = enriched
    .filter((i) => i.isRescueMission)
    .sort((a, b) => a.retrievability - b.retrievability);

  const forcedRescue =
    !holidayMode && !params.rescueAlreadyCompletedInSession && rescues.length > 0
      ? rescues[0]
      : null;
  const optionalRescues = forcedRescue ? rescues.slice(1) : rescues;

  const queue: SessionQueueItem[] = [];
  let usedMinutes = 0;

  if (forcedRescue) {
    queue.push(forcedRescue);
    usedMinutes += forcedRescue.estimatedMinutes;
  }

  // 2. Due non-rescue reviews, ordered to encourage discriminative contrast (`confusable_with`)
  const dueReviews = enriched
    .filter(
      (i) =>
        !i.isRescueMission &&
        i.reviewState.fsrs_state === State.Review &&
        new Date(i.reviewState.due_date).getTime() <= now.getTime()
    )
    .sort(
      (a, b) =>
        new Date(a.reviewState.due_date).getTime() -
        new Date(b.reviewState.due_date).getTime()
    );

  const remainingDue = [...dueReviews];
  while (remainingDue.length > 0 && usedMinutes < budget) {
    const prev = queue[queue.length - 1];
    let pickIndex = 0;

    // Prefer an item whose topic is `confusable_with` the previous Review item
    if (prev && prev.interleaveReason !== "blocked_new") {
      const confusables = confusableMap[prev.topicId] ?? [];
      const confIdx = remainingDue.findIndex((cand) =>
        confusables.includes(cand.topicId)
      );
      if (confIdx !== -1) {
        pickIndex = confIdx;
        remainingDue[pickIndex] = {
          ...remainingDue[pickIndex],
          interleaveReason: "confusable_interleave",
        };
      }
    }

    const chosen = remainingDue.splice(pickIndex, 1)[0];
    if (usedMinutes + chosen.estimatedMinutes > budget && queue.length > 0) {
      break;
    }
    queue.push(chosen);
    usedMinutes += chosen.estimatedMinutes;
  }

  // 3. Fill remaining budget with blocked New/Learning items (never randomly interleaved mid-acquisition)
  // In Holiday Mode, pause introducing brand-new items so workload stays light.
  const learningItems = enriched.filter((i) =>
    holidayMode
      ? i.reviewState.fsrs_state === State.Learning ||
        i.reviewState.fsrs_state === State.Relearning
      : i.reviewState.fsrs_state === State.New ||
        i.reviewState.fsrs_state === State.Learning ||
        i.reviewState.fsrs_state === State.Relearning
  );

  for (const item of learningItems) {
    if (usedMinutes + item.estimatedMinutes > budget && queue.length > 0) break;
    queue.push(item);
    usedMinutes += item.estimatedMinutes;
  }

  return {
    forcedRescue,
    optionalRescues,
    queue,
    totalEstimatedMinutes: Number(usedMinutes.toFixed(1)),
  };
}

import { z } from "zod";
import type { GeneratedQuestion } from "@/lib/types";
import { runVerificationGate } from "./verification-gate";

export type AiPurpose =
  | "question_generation"
  | "slip_classification"
  | "pass2_linking"
  | "rubric_marking";

export interface ModelRoutingConfig {
  haiku: string;
  sonnet: string;
}

export const DEFAULT_MODEL_ROUTING: ModelRoutingConfig = {
  haiku: "claude-3-5-haiku-latest",
  sonnet: "claude-sonnet-4-20250514",
};

/** Approximate GBP pricing per 1M tokens for transparent parent budget tracking */
const MODEL_PRICING_GBP_PER_1M: Record<
  "haiku" | "sonnet",
  { input: number; cachedInput: number; output: number }
> = {
  haiku: { input: 0.65, cachedInput: 0.07, output: 3.2 },
  sonnet: { input: 2.4, cachedInput: 0.24, output: 12.0 },
};

export interface AiUsageLogEntry {
  purpose: AiPurpose;
  model: string;
  input_tokens: number;
  output_tokens: number;
  cached_tokens: number;
  cost_gbp: number;
  created_at: string;
}

export interface ClaudeClientConfig {
  apiKey?: string | null;
  monthlyCapGbp?: number;
  currentMonthSpendGbp?: number;
  routing?: ModelRoutingConfig;
  fetchImpl?: typeof fetch;
}

export function selectModelForPurpose(
  purpose: AiPurpose,
  routing: ModelRoutingConfig = DEFAULT_MODEL_ROUTING
): { tier: "haiku" | "sonnet"; model: string } {
  if (purpose === "slip_classification" || purpose === "pass2_linking") {
    return { tier: "haiku", model: routing.haiku };
  }
  return { tier: "sonnet", model: routing.sonnet };
}

export function estimateCostGbp(params: {
  tier: "haiku" | "sonnet";
  inputTokens: number;
  cachedTokens: number;
  outputTokens: number;
}): number {
  const rates = MODEL_PRICING_GBP_PER_1M[params.tier];
  const uncachedInput = Math.max(0, params.inputTokens - params.cachedTokens);
  const cost =
    (uncachedInput / 1_000_000) * rates.input +
    (params.cachedTokens / 1_000_000) * rates.cachedInput +
    (params.outputTokens / 1_000_000) * rates.output;
  return Number(cost.toFixed(6));
}

export function checkAiAvailability(config: ClaudeClientConfig): {
  available: boolean;
  reason?: "missing_api_key" | "monthly_cap_exceeded";
} {
  const key = (config.apiKey ?? process.env.ANTHROPIC_API_KEY ?? "").trim();
  if (!key) {
    return { available: false, reason: "missing_api_key" };
  }
  const cap = config.monthlyCapGbp ?? 15;
  const spent = config.currentMonthSpendGbp ?? 0;
  if (spent >= cap) {
    return { available: false, reason: "monthly_cap_exceeded" };
  }
  return { available: true };
}

/** Extracts the first JSON object from a Claude text block (handles optional code fences). */
export function extractJsonObject(rawText: string): unknown {
  const trimmed = rawText.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) {
    throw new Error("No JSON object found in AI response.");
  }
  return JSON.parse(candidate.slice(start, end + 1));
}

interface RawClaudeResponse {
  content?: Array<{ type: string; text?: string }>;
  usage?: {
    input_tokens?: number;
    output_tokens?: number;
    cache_read_input_tokens?: number;
  };
}

async function callClaudeJson(params: {
  config: ClaudeClientConfig;
  purpose: AiPurpose;
  systemPrompt: string;
  cachedContext?: string;
  userPrompt: string;
  maxTokens?: number;
}): Promise<{ json: unknown; usage: AiUsageLogEntry }> {
  const apiKey = (
    params.config.apiKey ??
    process.env.ANTHROPIC_API_KEY ??
    ""
  ).trim();
  const { tier, model } = selectModelForPurpose(
    params.purpose,
    params.config.routing
  );
  const fetchFn = params.config.fetchImpl ?? fetch;

  const systemBlocks: Array<{
    type: "text";
    text: string;
    cache_control?: { type: "ephemeral" };
  }> = [{ type: "text", text: params.systemPrompt }];

  if (params.cachedContext) {
    systemBlocks.push({
      type: "text",
      text: params.cachedContext,
      cache_control: { type: "ephemeral" },
    });
  }

  const res = await fetchFn("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model,
      max_tokens: params.maxTokens ?? 1200,
      system: systemBlocks,
      messages: [{ role: "user", content: params.userPrompt }],
    }),
  });

  if (!res.ok) {
    throw new Error(`Anthropic API error (${res.status})`);
  }

  const data = (await res.json()) as RawClaudeResponse;
  const text =
    data.content?.find((b) => b.type === "text" && b.text)?.text ?? "";
  const inputTokens = data.usage?.input_tokens ?? 0;
  const outputTokens = data.usage?.output_tokens ?? 0;
  const cachedTokens = data.usage?.cache_read_input_tokens ?? 0;

  const usage: AiUsageLogEntry = {
    purpose: params.purpose,
    model,
    input_tokens: inputTokens,
    output_tokens: outputTokens,
    cached_tokens: cachedTokens,
    cost_gbp: estimateCostGbp({
      tier,
      inputTokens,
      cachedTokens,
      outputTokens,
    }),
    created_at: new Date().toISOString(),
  };

  return { json: extractJsonObject(text), usage };
}

const ErrorClassificationSchema = z.object({
  error_label: z.enum(["likely_slip", "likely_misconception"]),
  explanation: z.string().min(4).max(240),
  suggested_misconception_tag: z.string().nullable().optional(),
});

export type ErrorClassificationResult = z.infer<typeof ErrorClassificationSchema>;

/**
 * Classifies a novel wrong answer (not matched by deterministic distractors) using Haiku.
 * Falls back calmly if BYOK key is absent or monthly cap is hit.
 */
export async function classifyNovelError(
  input: {
    promptMarkdown: string;
    expectedLatex: string;
    studentAnswer: string;
    topicTitle: string;
  },
  config: ClaudeClientConfig = {}
): Promise<
  | {
      fallback: true;
      reason: "missing_api_key" | "monthly_cap_exceeded" | "api_error";
      result: ErrorClassificationResult;
    }
  | {
      fallback: false;
      result: ErrorClassificationResult;
      usage: AiUsageLogEntry;
    }
> {
  const availability = checkAiAvailability(config);
  if (!availability.available) {
    return {
      fallback: true,
      reason: availability.reason!,
      result: {
        error_label: "likely_slip",
        explanation:
          "Compare your working step-by-step against the worked solution to spot where it diverged.",
        suggested_misconception_tag: null,
      },
    };
  }

  try {
    const { json, usage } = await callClaudeJson({
      config,
      purpose: "slip_classification",
      systemPrompt:
        "You are a warm, concise UK KS3 Maths tutor. Classify a student's wrong answer as likely_slip or likely_misconception and give ONE supportive sentence of feedback. Respond strictly with JSON: {\"error_label\": \"likely_slip\"|\"likely_misconception\", \"explanation\": string, \"suggested_misconception_tag\": string|null}.",
      userPrompt: `Topic: ${input.topicTitle}\nQuestion: ${input.promptMarkdown}\nExpected answer: ${input.expectedLatex}\nStudent answer: ${input.studentAnswer}`,
      maxTokens: 250,
    });

    const parsed = ErrorClassificationSchema.safeParse(json);
    if (!parsed.success) {
      throw new Error("Invalid error classification schema from Claude");
    }
    return { fallback: false, result: parsed.data, usage };
  } catch {
    return {
      fallback: true,
      reason: "api_error",
      result: {
        error_label: "likely_slip",
        explanation:
          "Check each step against the worked solution—you're close!",
        suggested_misconception_tag: null,
      },
    };
  }
}

/**
 * Generates a fresh KS3 Maths question via Sonnet and runs it through the
 * Automated Verification Gate (Compute Engine + Zod + distractor non-equivalence).
 * Automatically retries once if the first candidate fails verification.
 */
export async function generateVerifiedAiQuestion(
  input: {
    topicTitle: string;
    skillSlug: string;
    skillDescription: string;
    yearGroup: 7 | 8 | 9;
    difficulty: 1 | 2 | 3;
    syllabusContext: string;
  },
  config: ClaudeClientConfig = {}
): Promise<
  | {
      fallback: true;
      reason: "missing_api_key" | "monthly_cap_exceeded" | "api_error";
      issues: string[];
    }
  | {
      fallback: false;
      verified: boolean;
      status: "verified_auto" | "draft";
      question: GeneratedQuestion | null;
      issues: string[];
      usageLogs: AiUsageLogEntry[];
    }
> {
  const availability = checkAiAvailability(config);
  if (!availability.available) {
    return {
      fallback: true,
      reason: availability.reason!,
      issues: [
        availability.reason === "missing_api_key"
          ? "No Anthropic BYOK API key configured—using deterministic templates."
          : "Monthly AI spend cap reached—continuing seamlessly with deterministic templates.",
      ],
    };
  }

  const systemPrompt =
    "You author UK KS3 Maths revision questions. Output ONLY a single valid JSON object matching the Keystage GeneratedQuestion schema (primary_skill_slug, question_type, difficulty, calculator_allowed, command_word, mark_value, prompt_markdown, diagram_spec: null, answer_spec, worked_solution_steps, faded_step_indices, distractors_json with 3 mathematically non-equivalent KS3 misconception distractors, hint_principle, source: \"ai\"). Never include markdown prose outside JSON.";

  const basePrompt = `Generate a Year ${input.yearGroup} KS3 Maths question (difficulty ${input.difficulty}/3) for:\nTopic: ${input.topicTitle}\nSkill slug: ${input.skillSlug}\nSkill description: ${input.skillDescription}`;

  const usageLogs: AiUsageLogEntry[] = [];
  let lastIssues: string[] = [];

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const prompt =
        attempt === 0
          ? basePrompt
          : `${basePrompt}\n\nYour previous draft failed automated Compute Engine verification with these errors:\n- ${lastIssues.join("\n- ")}\nFix every issue and output valid JSON only.`;

      const { json, usage } = await callClaudeJson({
        config,
        purpose: "question_generation",
        systemPrompt,
        cachedContext: `Syllabus Context:\n${input.syllabusContext}`,
        userPrompt: prompt,
        maxTokens: 1200,
      });
      usageLogs.push(usage);

      const gate = runVerificationGate(json);
      if (gate.passed && gate.question) {
        return {
          fallback: false,
          verified: true,
          status: "verified_auto",
          question: gate.question,
          issues: [],
          usageLogs,
        };
      }
      lastIssues = gate.issues;
    } catch (err) {
      return {
        fallback: true,
        reason: "api_error",
        issues: [
          err instanceof Error ? err.message : "Anthropic API request failed",
        ],
      };
    }
  }

  return {
    fallback: false,
    verified: false,
    status: "draft",
    question: null,
    issues: lastIssues,
    usageLogs,
  };
}

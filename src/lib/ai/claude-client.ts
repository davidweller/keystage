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

export type UkCommandWord =
  | "State"
  | "Describe"
  | "Explain"
  | "Compare"
  | "Evaluate";

const RubricMarkingSchema = z.object({
  marks_awarded: z.number().int().min(0).max(6),
  max_marks: z.number().int().min(1).max(6),
  strengths: z.string().min(2).max(280),
  missing_points: z.string().min(2).max(280),
});

export interface RubricMarkOutcome {
  marks_awarded: number;
  max_marks: number;
  fsrs_outcome: "good" | "hard" | "again";
  correct: boolean;
  strengths: string;
  missing_points: string;
  mode: "ai_sonnet" | "deterministic_rubric";
}

function mapMarksToFsrs(
  awarded: number,
  maxMarks: number
): { fsrs_outcome: "good" | "hard" | "again"; correct: boolean } {
  const ratio = maxMarks > 0 ? awarded / maxMarks : 0;
  if (ratio >= 0.8) return { fsrs_outcome: "good", correct: true };
  if (ratio >= 0.5) return { fsrs_outcome: "hard", correct: true };
  return { fsrs_outcome: "again", correct: false };
}

function deterministicRubricFallback(input: {
  markValue: number;
  markSchemeAnswer: string;
  studentResponse: string;
}): RubricMarkOutcome {
  const stop = new Set([
    "about", "after", "because", "between", "could", "every", "from", "have",
    "into", "more", "most", "only", "other", "should", "since", "some", "that",
    "their", "there", "these", "they", "this", "through", "very", "what", "when",
    "where", "which", "while", "with", "would",
  ]);
  const keywords = [
    ...new Set(
      (input.markSchemeAnswer.toLowerCase().match(/\b[a-z]{4,}\b/g) ?? []).filter(
        (w) => !stop.has(w)
      )
    ),
  ];
  const studentLower = input.studentResponse.toLowerCase();
  const matched = keywords.filter((kw) => studentLower.includes(kw));
  const coverage = keywords.length > 0 ? matched.length / keywords.length : 0;
  const awarded = Math.min(
    input.markValue,
    Math.round(coverage * input.markValue)
  );
  const { fsrs_outcome, correct } = mapMarksToFsrs(awarded, input.markValue);
  const missed = keywords.filter((kw) => !studentLower.includes(kw)).slice(0, 4);

  return {
    marks_awarded: awarded,
    max_marks: input.markValue,
    fsrs_outcome,
    correct,
    strengths:
      matched.length > 0
        ? `Included key ideas: ${matched.slice(0, 4).join(", ")}.`
        : "Good attempt—compare your phrasing carefully with the mark scheme.",
    missing_points:
      missed.length > 0
        ? `To earn full marks, include concepts like: ${missed.join(", ")}.`
        : "You covered all key marking points cleanly!",
    mode: "deterministic_rubric",
  };
}

/**
 * Marks a UK KS3/GCSE command-word short written answer (1–6 marks) using Sonnet,
 * mapping partial marks cleanly to FSRS outcomes (Good / Hard / Again).
 * Gracefully degrades to keyword rubric scoring when BYOK API key is absent or cap is reached.
 */
export async function markShortWrittenRubric(
  input: {
    commandWord: UkCommandWord;
    markValue: number;
    prompt: string;
    markSchemeAnswer: string;
    studentResponse: string;
    topicTitle: string;
  },
  config: ClaudeClientConfig = {}
): Promise<{ result: RubricMarkOutcome; usage?: AiUsageLogEntry }> {
  const availability = checkAiAvailability(config);
  if (!availability.available) {
    return {
      result: deterministicRubricFallback(input),
    };
  }

  try {
    const { json, usage } = await callClaudeJson({
      config,
      purpose: "rubric_marking",
      systemPrompt:
        'You are a supportive UK KS3/GCSE examiner marking a short written answer strictly against the command word and mark scheme. Respond ONLY with JSON: {"marks_awarded": integer, "max_marks": integer, "strengths": string, "missing_points": string}.',
      userPrompt: `Topic: ${input.topicTitle}\nCommand word: ${input.commandWord} (${input.markValue} marks)\nQuestion: ${input.prompt}\nMark scheme: ${input.markSchemeAnswer}\nStudent response: ${input.studentResponse}`,
      maxTokens: 350,
    });

    const parsed = RubricMarkingSchema.safeParse(json);
    if (!parsed.success) {
      throw new Error("Invalid rubric response");
    }
    const clampedAwarded = Math.min(input.markValue, parsed.data.marks_awarded);
    const { fsrs_outcome, correct } = mapMarksToFsrs(
      clampedAwarded,
      input.markValue
    );

    return {
      result: {
        marks_awarded: clampedAwarded,
        max_marks: input.markValue,
        fsrs_outcome,
        correct,
        strengths: parsed.data.strengths,
        missing_points: parsed.data.missing_points,
        mode: "ai_sonnet",
      },
      usage,
    };
  } catch {
    return { result: deterministicRubricFallback(input) };
  }
}

const VisionWorkingSchema = z.object({
  transcription: z.string().min(1).max(600),
  feedback: z.string().min(4).max(320),
  possible_misconception: z.string().nullable().optional(),
});

export type VisionWorkingResult = z.infer<typeof VisionWorkingSchema>;

/**
 * Phase 2 On-Demand Vision Working Check (PRD §5.5):
 * Analyses a cropped/downscaled PNG data URL from the student's scratchpad and
 * returns the transcription FIRST so the student can confirm before any feedback/flag is logged.
 */
export async function checkScratchpadWorkingVision(
  input: {
    imageDataUrl: string;
    promptMarkdown: string;
    expectedLatex: string;
  },
  config: ClaudeClientConfig = {}
): Promise<
  | {
      fallback: true;
      reason: "missing_api_key" | "monthly_cap_exceeded" | "api_error";
      message: string;
    }
  | {
      fallback: false;
      result: VisionWorkingResult;
      usage: AiUsageLogEntry;
    }
> {
  const availability = checkAiAvailability(config);
  if (!availability.available) {
    return {
      fallback: true,
      reason: availability.reason!,
      message:
        availability.reason === "missing_api_key"
          ? "Vision working checks activate automatically once a parent adds an Anthropic BYOK key. Meanwhile, Paper Self-Check and local scratchpad are always free!"
          : "Monthly AI spend cap reached—your scratchpad still works locally for rough working!",
    };
  }

  const base64Match = input.imageDataUrl.match(
    /^data:image\/(png|jpeg|webp);base64,(.+)$/
  );
  if (!base64Match) {
    return {
      fallback: true,
      reason: "api_error",
      message: "Could not read scratchpad image payload.",
    };
  }

  const mediaType = `image/${base64Match[1]}` as
    | "image/png"
    | "image/jpeg"
    | "image/webp";
  const base64Data = base64Match[2];
  const apiKey = (config.apiKey ?? process.env.ANTHROPIC_API_KEY ?? "").trim();
  const { tier, model } = selectModelForPurpose(
    "rubric_marking",
    config.routing
  );
  const fetchFn = config.fetchImpl ?? fetch;

  try {
    const res = await fetchFn("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model,
        max_tokens: 450,
        system:
          'You read a UK KS3 student\'s handwritten scratchpad working. First transcribe what you see accurately, then give ONE supportive tip without spoiling the whole method. Respond ONLY with JSON: {"transcription": string, "feedback": string, "possible_misconception": string|null}.',
        messages: [
          {
            role: "user",
            content: [
              {
                type: "image",
                source: {
                  type: "base64",
                  media_type: mediaType,
                  data: base64Data,
                },
              },
              {
                type: "text",
                text: `Question: ${input.promptMarkdown}\nExpected answer (for teacher verification only): ${input.expectedLatex}\nTranscribe the student's working and give brief, supportive step feedback.`,
              },
            ],
          },
        ],
      }),
    });

    if (!res.ok) throw new Error(`Anthropic Vision HTTP ${res.status}`);
    const data = (await res.json()) as RawClaudeResponse;
    const text =
      data.content?.find((b) => b.type === "text" && b.text)?.text ?? "";
    const parsed = VisionWorkingSchema.safeParse(extractJsonObject(text));
    if (!parsed.success) throw new Error("Invalid Vision schema");

    const usage: AiUsageLogEntry = {
      purpose: "rubric_marking",
      model,
      input_tokens: data.usage?.input_tokens ?? 0,
      output_tokens: data.usage?.output_tokens ?? 0,
      cached_tokens: data.usage?.cache_read_input_tokens ?? 0,
      cost_gbp: estimateCostGbp({
        tier,
        inputTokens: data.usage?.input_tokens ?? 0,
        cachedTokens: data.usage?.cache_read_input_tokens ?? 0,
        outputTokens: data.usage?.output_tokens ?? 0,
      }),
      created_at: new Date().toISOString(),
    };

    return { fallback: false, result: parsed.data, usage };
  } catch {
    return {
      fallback: true,
      reason: "api_error",
      message:
        "Could not reach Vision right now—use Reveal Worked Solution to self-check your steps.",
    };
  }
}

const ProposedLinkSchema = z.object({
  topic_slug: z.string().min(1),
  related_topic_slug: z.string().min(1),
  link_type: z.enum(["prerequisite", "confusable_with"]),
  rationale: z.string().min(4).max(200),
});

const Pass2LinksSchema = z.object({
  links: z.array(ProposedLinkSchema),
});

export type ProposedTopicLink = z.infer<typeof ProposedLinkSchema>;

export interface Pass2TopicSummary {
  slug: string;
  title: string;
  year_group: 7 | 8 | 9;
  strand: string;
  existing_prerequisites: string[];
  existing_confusables: string[];
}

function deterministicPass2Links(
  topics: Pass2TopicSummary[]
): ProposedTopicLink[] {
  const proposals: ProposedTopicLink[] = [];
  const seen = new Set<string>();

  const tokensOf = (title: string) =>
    new Set(
      (title.toLowerCase().match(/\b[a-z]{4,}\b/g) ?? []).filter(
        (w) => !["year", "intro", "introduction", "basic", "problem", "solving", "using"].includes(w)
      )
    );

  for (const dst of topics) {
    const dstTokens = tokensOf(dst.title);
    for (const src of topics) {
      if (src.slug === dst.slug) continue;
      if (src.strand !== dst.strand) continue;

      const srcTokens = tokensOf(src.title);
      const overlap = [...dstTokens].filter((t) => srcTokens.has(t));
      if (overlap.length === 0) continue;

      if (
        src.year_group < dst.year_group &&
        !dst.existing_prerequisites.includes(src.slug)
      ) {
        const key = `pre:${dst.slug}->${src.slug}`;
        if (!seen.has(key)) {
          seen.add(key);
          proposals.push({
            topic_slug: dst.slug,
            related_topic_slug: src.slug,
            link_type: "prerequisite",
            rationale: `Spiral progression in ${dst.strand} (shared concept: ${overlap[0]}).`,
          });
        }
      } else if (
        src.year_group === dst.year_group &&
        !dst.existing_confusables.includes(src.slug) &&
        !src.existing_confusables.includes(dst.slug)
      ) {
        const pairKey = [src.slug, dst.slug].sort().join("<->");
        if (!seen.has(pairKey)) {
          seen.add(pairKey);
          proposals.push({
            topic_slug: dst.slug,
            related_topic_slug: src.slug,
            link_type: "confusable_with",
            rationale: `Same-year ${dst.strand} topics sharing "${overlap[0]}" — good candidate for interleaved contrast.`,
          });
        }
      }
      if (proposals.length >= 12) return proposals;
    }
  }
  return proposals;
}

/**
 * Pass 2 Cross-Year & Confusable Topic Linker (PRD §12.5):
 * Uses lightweight Haiku to review saved Years 7–9 topics and propose new
 * `prerequisite` and `confusable_with` links for visual approval.
 * Falls back cleanly to deterministic spiral-strand analysis when no API key is set.
 */
export async function proposePass2TopicLinks(
  input: {
    subjectName: string;
    topics: Pass2TopicSummary[];
  },
  config: ClaudeClientConfig = {}
): Promise<{
  mode: "ai_haiku" | "deterministic_spiral";
  links: ProposedTopicLink[];
  usage?: AiUsageLogEntry;
}> {
  const validSlugs = new Set(input.topics.map((t) => t.slug));
  const availability = checkAiAvailability(config);
  if (!availability.available) {
    return {
      mode: "deterministic_spiral",
      links: deterministicPass2Links(input.topics),
    };
  }

  try {
    const compactList = input.topics
      .map(
        (t) =>
          `Y${t.year_group} [${t.strand}] ${t.slug}: ${t.title} (prereqs: ${t.existing_prerequisites.join(",") || "none"})`
      )
      .join("\n");

    const { json, usage } = await callClaudeJson({
      config,
      purpose: "pass2_linking",
      systemPrompt:
        'You are a UK KS3 curriculum designer. Review Years 7–9 topics and propose up to 8 missing prerequisite or confusable_with links using ONLY the exact provided slugs. Respond strictly with JSON: {"links": [{"topic_slug": string, "related_topic_slug": string, "link_type": "prerequisite"|"confusable_with", "rationale": string}]}.',
      userPrompt: `Subject: ${input.subjectName}\nTopics:\n${compactList}`,
      maxTokens: 700,
    });

    const parsed = Pass2LinksSchema.safeParse(json);
    if (!parsed.success) throw new Error("Invalid Pass-2 links schema");

    const cleanLinks = parsed.data.links.filter(
      (l) =>
        l.topic_slug !== l.related_topic_slug &&
        validSlugs.has(l.topic_slug) &&
        validSlugs.has(l.related_topic_slug)
    );
    return { mode: "ai_haiku", links: cleanLinks, usage };
  } catch {
    return {
      mode: "deterministic_spiral",
      links: deterministicPass2Links(input.topics),
    };
  }
}

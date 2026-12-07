import { describe, expect, it } from "vitest";
import {
  checkAiAvailability,
  checkScratchpadWorkingVision,
  classifyNovelError,
  DEFAULT_MODEL_ROUTING,
  estimateCostGbp,
  extractJsonObject,
  generateVerifiedAiQuestion,
  markShortWrittenRubric,
  proposePass2TopicLinks,
  selectModelForPurpose,
} from "./claude-client";

describe("Server-side Claude AI wrapper", () => {
  it("routes lightweight tasks to Haiku and generation/rubrics to Sonnet", () => {
    expect(selectModelForPurpose("slip_classification").tier).toBe("haiku");
    expect(selectModelForPurpose("pass2_linking").tier).toBe("haiku");
    expect(selectModelForPurpose("question_generation").tier).toBe("sonnet");
    expect(selectModelForPurpose("rubric_marking").tier).toBe("sonnet");
    expect(selectModelForPurpose("question_generation").model).toBe(
      DEFAULT_MODEL_ROUTING.sonnet
    );
  });

  it("applies prompt-cache discount when estimating GBP cost", () => {
    const uncached = estimateCostGbp({
      tier: "sonnet",
      inputTokens: 100_000,
      cachedTokens: 0,
      outputTokens: 10_000,
    });
    const cached = estimateCostGbp({
      tier: "sonnet",
      inputTokens: 100_000,
      cachedTokens: 80_000,
      outputTokens: 10_000,
    });
    expect(cached).toBeLessThan(uncached);
  });

  it("enforces monthly spend cap and graceful missing-key fallback", () => {
    expect(checkAiAvailability({ apiKey: "" })).toEqual({
      available: false,
      reason: "missing_api_key",
    });
    expect(
      checkAiAvailability({
        apiKey: "sk-ant-test",
        monthlyCapGbp: 10,
        currentMonthSpendGbp: 10.2,
      })
    ).toEqual({
      available: false,
      reason: "monthly_cap_exceeded",
    });
  });

  it("extracts JSON cleanly from fenced code blocks", () => {
    const obj = extractJsonObject('```json\n{"ok": true, "n": 42}\n```');
    expect(obj).toEqual({ ok: true, n: 42 });
  });

  it("falls back gracefully on classifyNovelError when no API key is set", async () => {
    const res = await classifyNovelError(
      {
        promptMarkdown: "Solve 2x + 3 = 11",
        expectedLatex: "4",
        studentAnswer: "7",
        topicTitle: "Linear Equations",
      },
      { apiKey: "" }
    );
    expect(res.fallback).toBe(true);
    expect(res.result.error_label).toBe("likely_slip");
  });

  it("auto-verifies a valid generated question and logs usage via mocked fetch", async () => {
    const validCandidate = {
      primary_skill_slug: "solve-two-step-linear-equation",
      secondary_skill_slugs: [],
      question_type: "worked_problem",
      difficulty: 2,
      calculator_allowed: false,
      command_word: "Solve",
      mark_value: 2,
      template_id: null,
      template_params_json: null,
      prompt_markdown: "Solve 3x + 4 = 19.",
      diagram_spec: null,
      answer_spec: { check_mode: "numeric", expected_latex: "5", tolerance: 0 },
      worked_solution_steps: [
        { step_number: 1, explanation: "Subtract 4 from both sides: 3x = 15.", expected_expression: "15" },
        { step_number: 2, explanation: "Divide by 3: x = 5.", expected_expression: "5" },
      ],
      faded_step_indices: [2],
      distractors_json: [
        { latex: "7.67", misconception_tag: "added-instead-of-subtracted" },
        { latex: "15", misconception_tag: "forgot-final-division" },
        { latex: "-5", misconception_tag: "sign-error" },
      ],
      hint_principle: "Undo +4 first, then divide by 3.",
      source: "ai",
    };

    const mockFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          content: [{ type: "text", text: JSON.stringify(validCandidate) }],
          usage: {
            input_tokens: 1200,
            output_tokens: 350,
            cache_read_input_tokens: 800,
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );

    const out = await generateVerifiedAiQuestion(
      {
        topicTitle: "Solving Linear Equations",
        skillSlug: "solve-two-step-linear-equation",
        skillDescription: "Solve two-step linear equations",
        yearGroup: 8,
        difficulty: 2,
        syllabusContext: "TGGS Year 8 Algebra",
      },
      { apiKey: "sk-ant-mock", fetchImpl: mockFetch }
    );

    expect(out.fallback).toBe(false);
    if (!out.fallback) {
      expect(out.verified).toBe(true);
      expect(out.status).toBe("verified_auto");
      expect(out.usageLogs).toHaveLength(1);
      expect(out.usageLogs[0].cached_tokens).toBe(800);
      expect(out.question?.answer_spec.expected_latex).toBe("5");
    }
  });

  it("scores command-word written answers deterministically when no API key is set", async () => {
    const res = await markShortWrittenRubric(
      {
        commandWord: "Explain",
        markValue: 3,
        prompt: "What is the role of mitochondria?",
        markSchemeAnswer:
          "Mitochondria are the site of aerobic respiration releasing energy for the cell.",
        studentResponse:
          "Mitochondria carry out aerobic respiration and release energy.",
        topicTitle: "Cells & Microscopy",
      },
      { apiKey: "" }
    );
    expect(res.result.mode).toBe("deterministic_rubric");
    expect(res.result.marks_awarded).toBeGreaterThanOrEqual(2);
    expect(res.result.correct).toBe(true);
  });

  it("returns a calm fallback for Vision working checks when no API key is set", async () => {
    const res = await checkScratchpadWorkingVision(
      {
        imageDataUrl: "data:image/png;base64,iVBORw0KGgo=",
        promptMarkdown: "Solve 2x + 3 = 11",
        expectedLatex: "4",
      },
      { apiKey: "" }
    );
    expect(res.fallback).toBe(true);
  });

  it("proposes cross-year spiral links deterministically on Pass 2 when no API key is set", async () => {
    const res = await proposePass2TopicLinks(
      {
        subjectName: "Maths",
        topics: [
          {
            slug: "y7-angles",
            title: "Angles on Straight Lines",
            year_group: 7,
            strand: "Geometry",
            existing_prerequisites: [],
            existing_confusables: [],
          },
          {
            slug: "y8-angles-parallel",
            title: "Angles in Parallel Lines",
            year_group: 8,
            strand: "Geometry",
            existing_prerequisites: [],
            existing_confusables: [],
          },
        ],
      },
      { apiKey: "" }
    );
    expect(res.mode).toBe("deterministic_spiral");
    expect(res.links.length).toBe(1);
    expect(res.links[0]).toMatchObject({
      topic_slug: "y8-angles-parallel",
      related_topic_slug: "y7-angles",
      link_type: "prerequisite",
    });
  });
});

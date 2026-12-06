import { describe, expect, it } from "vitest";
import { generateFromTemplate, listTemplateIds } from "@/lib/math/templates";
import { runVerificationGate } from "./verification-gate";

describe("TypeScript Template Registry & Automated Verification Gate", () => {
  it("verifies every registered template across difficulty tiers 1–3 as verified_auto", () => {
    const templateIds = listTemplateIds();
    expect(templateIds.length).toBeGreaterThanOrEqual(5);

    for (const id of templateIds) {
      for (const tier of [1, 2, 3] as const) {
        for (const seed of [101, 202, 303]) {
          const q = generateFromTemplate(id, tier, seed);
          const gate = runVerificationGate(q);
          expect(gate.passed, `${id} (tier ${tier}, seed ${seed}): ${gate.issues.join("; ")}`).toBe(
            true
          );
          expect(gate.status).toBe("verified_auto");
        }
      }
    }
  });

  it("rejects AI-generated questions with equivalent distractors (e.g. 0.5 vs 1/2)", () => {
    const badQuestion = {
      primary_skill_slug: "add-fractions-unlike-denominators",
      question_type: "free_response",
      difficulty: 1,
      prompt_markdown: "Calculate 1/4 + 1/4.",
      answer_spec: {
        check_mode: "simplified_fraction",
        expected_latex: "\\frac{1}{2}",
      },
      worked_solution_steps: [
        { step_number: 1, explanation: "1/4 + 1/4 = 2/4 = 1/2", expected_expression: "\\frac{1}{2}" },
      ],
      distractors_json: [
        { latex: "0.5", misconception_tag: "bad-ai-distractor" },
      ],
      source: "ai",
    };

    const gate = runVerificationGate(badQuestion);
    expect(gate.passed).toBe(false);
    expect(gate.status).toBe("draft");
    expect(gate.issues.some((i) => i.includes("mathematically equal"))).toBe(true);
  });

  it("rejects questions where final worked step disagrees with expected_latex", () => {
    const mismatched = {
      primary_skill_slug: "solve-two-step-linear-equation",
      question_type: "worked_problem",
      difficulty: 2,
      prompt_markdown: "Solve 2x + 3 = 11",
      answer_spec: {
        check_mode: "numeric",
        expected_latex: "4",
      },
      worked_solution_steps: [
        { step_number: 1, explanation: "2x = 8", expected_expression: "8" },
        { step_number: 2, explanation: "x = 5 (AI hallucination!)", expected_expression: "5" },
      ],
      source: "ai",
    };

    const gate = runVerificationGate(mismatched);
    expect(gate.passed).toBe(false);
    expect(gate.issues.some((i) => i.includes("Final worked step"))).toBe(true);
  });

  it("rejects unimplemented diagram_spec types via strict Zod schema", () => {
    const invalidDiagram = {
      primary_skill_slug: "geometry",
      question_type: "free_response",
      difficulty: 2,
      prompt_markdown: "Find the angle.",
      diagram_spec: {
        type: "hallucinated_3d_icosahedron",
        params: {},
      },
      answer_spec: { check_mode: "numeric", expected_latex: "60" },
    };

    const gate = runVerificationGate(invalidDiagram);
    expect(gate.passed).toBe(false);
    expect(gate.issues.some((i) => i.includes("diagram_spec"))).toBe(true);
  });
});

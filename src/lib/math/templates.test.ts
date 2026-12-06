import { describe, expect, it } from "vitest";
import { generateFromTemplate, listTemplateIds } from "./templates";
import { runVerificationGate } from "@/lib/ai/verification-gate";
import type { DifficultyTier } from "@/lib/types";

describe("KS3 Maths Template Registry & Automated Verification Gate", () => {
  const templateIds = listTemplateIds();
  const tiers: DifficultyTier[] = [1, 2, 3];
  const seeds = [101, 202, 303, 404, 505, 606, 707, 808];

  it("registers at least 15 KS3 Maths templates", () => {
    expect(templateIds.length).toBeGreaterThanOrEqual(15);
  });

  for (const templateId of templateIds) {
    it(`passes automated verification gate across tiers 1–3 and multiple seeds: ${templateId}`, () => {
      for (const tier of tiers) {
        for (const seed of seeds) {
          const candidate = generateFromTemplate(templateId, tier, seed);
          const gate = runVerificationGate(candidate);

          expect(
            gate.passed,
            `Template "${templateId}" (tier=${tier}, seed=${seed}) failed verification: ${gate.issues.join("; ")}`
          ).toBe(true);
          expect(gate.status).toBe("verified_auto");

          // Every template should supply at least 2 distinct distractors for MCQ & misconception tagging
          expect(
            candidate.distractors_json.length,
            `Template "${templateId}" (tier=${tier}, seed=${seed}) has fewer than 2 distractors`
          ).toBeGreaterThanOrEqual(2);

          // Worked steps should exist for Lesson / Paper / Hints modes
          expect(candidate.worked_solution_steps.length).toBeGreaterThanOrEqual(2);
        }
      }
    });
  }
});

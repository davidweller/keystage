import { describe, expect, it } from "vitest";
import { createDemoTopics } from "@/lib/demo-data";
import {
  applyEquationOperation,
  CHEM_BALANCE_PUZZLES,
  evaluateChemBalance,
  formatFullEquation,
  isLinearEquationSolved,
  MATHS_BALANCE_PUZZLES,
} from "./balance-scale";

describe("Balance the Scale (Maths Equations & Chemistry)", () => {
  it("solves two-step, bracket, fraction, and both-sides equations symmetrically", () => {
    const topics = createDemoTopics();
    const validSlugs = new Set(topics.map((t) => t.slug));

    for (const p of MATHS_BALANCE_PUZZLES) {
      expect(validSlugs.has(p.topicSlug)).toBe(true);
    }

    // Solve 3x + 5 = 17 -> subtract 5 -> divide by 3 -> x = 4
    const p1 = MATHS_BALANCE_PUZZLES[0];
    expect(formatFullEquation(p1.initial)).toBe("3x + 5 = 17");

    // Attempting premature ÷3 should be rejected gently
    const badDiv = applyEquationOperation(p1.initial, {
      id: "div:3",
      kind: "div_both",
      value: 3,
      label: "÷ 3",
    });
    expect(badDiv.ok).toBe(false);

    const step1 = applyEquationOperation(p1.initial, {
      id: "add:-5",
      kind: "add_const",
      value: -5,
      label: "− 5",
    });
    expect(step1.ok).toBe(true);
    expect(formatFullEquation(step1.nextState)).toBe("3x = 12");

    const step2 = applyEquationOperation(step1.nextState, {
      id: "div:3",
      kind: "div_both",
      value: 3,
      label: "÷ 3",
    });
    expect(step2.ok).toBe(true);
    expect(step2.solved).toBe(true);
    expect(isLinearEquationSolved(step2.nextState)).toBe(true);
    expect(step2.nextState.rightC).toBe(p1.solutionX);

    // Solve 2(x + 4) = 18 via divide by 2 then −4
    const pBracket = MATHS_BALANCE_PUZZLES.find((p) => p.id === "bal-m-7")!;
    const b1 = applyEquationOperation(pBracket.initial, {
      id: "div:2",
      kind: "div_both",
      value: 2,
      label: "÷ 2",
    });
    expect(b1.ok).toBe(true);
    expect(formatFullEquation(b1.nextState)).toBe("x + 4 = 9");
    const b2 = applyEquationOperation(b1.nextState, {
      id: "add:-4",
      kind: "add_const",
      value: -4,
      label: "− 4",
    });
    expect(b2.solved).toBe(true);
    expect(b2.nextState.rightC).toBe(5);
  });

  it("balances every Chemistry stoichiometry puzzle via mhchem grader & catches non-lowest multiples", () => {
    const topics = createDemoTopics();
    const validSlugs = new Set(topics.map((t) => t.slug));

    for (const p of CHEM_BALANCE_PUZZLES) {
      expect(validSlugs.has(p.topicSlug)).toBe(true);

      // Expected coefficients should pass atom count + lowest ratio + mhchem grader
      const exact = evaluateChemBalance(
        p,
        p.reactants.map((r) => r.expectedCoeff),
        p.products.map((pr) => pr.expectedCoeff)
      );
      expect(exact.allAtomsBalanced, `Atoms failed for ${p.id}`).toBe(true);
      expect(exact.isLowestRatio, `Ratio failed for ${p.id}`).toBe(true);
      expect(exact.isExactGraderMatch, `Grader failed for ${p.id}`).toBe(true);

      // Doubling all coefficients balances atoms but fails lowest-ratio check!
      const doubled = evaluateChemBalance(
        p,
        p.reactants.map((r) => r.expectedCoeff * 2),
        p.products.map((pr) => pr.expectedCoeff * 2)
      );
      expect(doubled.allAtomsBalanced).toBe(true);
      expect(doubled.isLowestRatio).toBe(false);
      expect(doubled.isExactGraderMatch).toBe(false);
    }
  });
});

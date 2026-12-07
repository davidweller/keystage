import { describe, expect, it } from "vitest";
import { gradeAnswer, gradeChemicalEquation } from "./grader";

describe("KS3 Compute Engine Maths & Science Grader", () => {
  it("grades numeric answers, strips variable assignment, and handles mixed numbers", () => {
    const res1 = gradeAnswer("x = 4", {
      check_mode: "numeric",
      expected_latex: "4",
    });
    expect(res1.correct).toBe(true);

    // Mixed numbers MUST parse as 1 + 1/2 = 1.5, NOT 1 * 1/2 = 0.5
    const mixedLatex = gradeAnswer("1\\frac{1}{2}", {
      check_mode: "numeric",
      expected_latex: "1.5",
    });
    expect(mixedLatex.correct).toBe(true);

    const mixedPlain = gradeAnswer("1 1/2", {
      check_mode: "numeric",
      expected_latex: "\\frac{3}{2}",
    });
    expect(mixedPlain.correct).toBe(true);

    const wrongHalf = gradeAnswer("0.5", {
      check_mode: "numeric",
      expected_latex: "1.5",
    });
    expect(wrongHalf.correct).toBe(false);
  });

  it("handles SI unit conversion and prompts on missing required unit", () => {
    const converted = gradeAnswer("1500 g", {
      check_mode: "numeric",
      expected_latex: "1.5",
      unit: "kg",
      require_unit: true,
    });
    expect(converted.correct).toBe(true);

    const missing = gradeAnswer("1.5", {
      check_mode: "numeric",
      expected_latex: "1.5",
      unit: "kg",
      require_unit: true,
    });
    expect(missing.correct).toBe(false);
    expect(missing.status).toBe("missing_unit");

    const wrongUnit = gradeAnswer("1.5 m", {
      check_mode: "numeric",
      expected_latex: "1.5",
      unit: "kg",
      require_unit: true,
    });
    expect(wrongUnit.correct).toBe(false);
    expect(wrongUnit.status).toBe("wrong_unit");
  });

  it("checks rounding to decimal places and significant figures", () => {
    const exactDp = gradeAnswer("3.14", {
      check_mode: "numeric",
      expected_latex: "3.14159",
      decimal_places: 2,
    });
    expect(exactDp.correct).toBe(true);

    const tooManyDp = gradeAnswer("3.14159", {
      check_mode: "numeric",
      expected_latex: "3.14159",
      decimal_places: 2,
    });
    expect(tooManyDp.correct).toBe(false);
    expect(tooManyDp.status).toBe("rounding_error");

    const sigFigs = gradeAnswer("0.0457", {
      check_mode: "numeric",
      expected_latex: "0.04568",
      significant_figures: 3,
    });
    expect(sigFigs.correct).toBe(true);
  });

  it("distinguishes factorised vs expanded expressions via AST inspection", () => {
    // Factorised mode accepts 4(x + 2), rejects expanded 4x + 8, rejects incomplete 2(2x + 4)
    expect(
      gradeAnswer("4(x+2)", {
        check_mode: "factorised",
        expected_latex: "4(x+2)",
      }).correct
    ).toBe(true);

    const expandedAttempt = gradeAnswer("4x+8", {
      check_mode: "factorised",
      expected_latex: "4(x+2)",
    });
    expect(expandedAttempt.correct).toBe(false);
    expect(expandedAttempt.status).toBe("wrong_form");

    const incompleteFactor = gradeAnswer("2(2x+4)", {
      check_mode: "factorised",
      expected_latex: "4(x+2)",
    });
    expect(incompleteFactor.correct).toBe(false);
    expect(incompleteFactor.status).toBe("wrong_form");

    // Expanded mode accepts 2x + 6, rejects 2(x + 3)
    expect(
      gradeAnswer("6 + 2x", {
        check_mode: "expanded",
        expected_latex: "2x+6",
      }).correct
    ).toBe(true);

    const unexpanded = gradeAnswer("2(x+3)", {
      check_mode: "expanded",
      expected_latex: "2x+6",
    });
    expect(unexpanded.correct).toBe(false);
    expect(unexpanded.status).toBe("wrong_form");
  });

  it("enforces simplified fractions and standard form", () => {
    expect(
      gradeAnswer("3/4", {
        check_mode: "simplified_fraction",
        expected_latex: "\\frac{3}{4}",
      }).correct
    ).toBe(true);

    const unsimplified = gradeAnswer("6/8", {
      check_mode: "simplified_fraction",
      expected_latex: "\\frac{3}{4}",
    });
    expect(unsimplified.correct).toBe(false);
    expect(unsimplified.status).toBe("unsimplified");

    expect(
      gradeAnswer("4.5 × 10^4", {
        check_mode: "standard_form",
        expected_latex: "4.5 \\times 10^{4}",
      }).correct
    ).toBe(true);

    const badMantissa = gradeAnswer("45 × 10^3", {
      check_mode: "standard_form",
      expected_latex: "4.5 \\times 10^{4}",
    });
    expect(badMantissa.correct).toBe(false);
    expect(badMantissa.status).toBe("wrong_form");
  });

  it("grades inequalities (including flipped), coordinates, ratios, and multiple roots", () => {
    expect(
      gradeAnswer("4 < x", {
        check_mode: "inequality",
        expected_latex: "x > 4",
      }).correct
    ).toBe(true);

    expect(
      gradeAnswer("(3, -5)", {
        check_mode: "coordinate",
        expected_latex: "(3, -5)",
      }).correct
    ).toBe(true);

    expect(
      gradeAnswer("2:3", {
        check_mode: "ratio",
        expected_latex: "2:3",
      }).correct
    ).toBe(true);
    expect(
      gradeAnswer("4:6", {
        check_mode: "ratio",
        expected_latex: "2:3",
      }).status
    ).toBe("unsimplified");

    expect(
      gradeAnswer("x = -2 or x = 3", {
        check_mode: "multiple_roots",
        expected_latex: "3, -2",
      }).correct
    ).toBe(true);
  });

  it("deterministically matches known misconception distractors at zero AI cost", () => {
    const res = gradeAnswer(
      "115°",
      {
        check_mode: "numeric",
        expected_latex: "65",
        unit: "°",
      },
      [
        {
          latex: "115",
          misconception_tag: "confused-alternate-cointerior",
          feedback: "Alternate angles are equal, not supplementary.",
        },
      ]
    );
    expect(res.correct).toBe(false);
    expect(res.misconception_tag).toBe("confused-alternate-cointerior");
    expect(res.feedback).toContain("Alternate angles are equal");
  });

  it("handles MathLive-emitted LaTeX idioms (\\dfrac, \\left/\\right, \\text units, \\%)", () => {
    expect(
      gradeAnswer("\\dfrac{3}{4}", {
        check_mode: "simplified_fraction",
        expected_latex: "\\frac{3}{4}",
      }).correct
    ).toBe(true);

    expect(
      gradeAnswer("\\left(x+2\\right)\\left(x+3\\right)", {
        check_mode: "factorised",
        expected_latex: "(x+2)(x+3)",
      }).correct
    ).toBe(true);

    expect(
      gradeAnswer("1500\\text{ g}", {
        check_mode: "numeric",
        expected_latex: "1.5",
        unit: "kg",
        require_unit: true,
      }).correct
    ).toBe(true);

    expect(
      gradeAnswer("65^{\\circ}", {
        check_mode: "numeric",
        expected_latex: "65",
        unit: "°",
        require_unit: true,
      }).correct
    ).toBe(true);

    expect(
      gradeAnswer("50\\%", {
        check_mode: "numeric",
        expected_latex: "50",
        unit: "%",
      }).correct
    ).toBe(true);
  });

  it("grades mhchem chemical equations deterministically and detects unbalanced stoichiometry", () => {
    // Reordered reactants in mhchem syntax
    const balanced = gradeChemicalEquation(
      "\\ce{O2 + 2Mg -> 2MgO}",
      "\\ce{2Mg + O2 -> 2MgO}"
    );
    expect(balanced.correct).toBe(true);

    // Subscript LaTeX syntax with \rightarrow
    const latexBalanced = gradeChemicalEquation(
      "2Mg + O_2 \\rightarrow 2MgO",
      "2Mg + O2 -> 2MgO"
    );
    expect(latexBalanced.correct).toBe(true);

    // Right species, unbalanced stoichiometry
    const unbalanced = gradeChemicalEquation(
      "\\ce{Mg + O2 -> MgO}",
      "\\ce{2Mg + O2 -> 2MgO}"
    );
    expect(unbalanced.correct).toBe(false);
    expect(unbalanced.misconception_tag).toBe("unbalanced-chemical-equation");
  });
});

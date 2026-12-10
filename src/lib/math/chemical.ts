import type { Distractor } from "@/lib/types";

export interface ChemicalGradeResult {
  correct: boolean;
  status:
    | "correct"
    | "incorrect"
    | "missing_unit"
    | "wrong_unit"
    | "wrong_form"
    | "unsimplified"
    | "rounding_error"
    | "invalid_input";
  feedback: string;
  misconception_tag: string | null;
  matched_distractor: Distractor | null;
  normalised_input: string;
}

/**
 * Normalises mhchem (\ce{...}) or plain-text chemical equations into canonical
 * sorted reactant/product multisets so order (e.g. O2 + 2Mg -> 2MgO vs 2Mg + O2 -> 2MgO)
 * is accepted deterministically while unbalanced stoichiometry is caught.
 */
export function normaliseChemicalEquation(raw: string): {
  reactants: string[];
  products: string[];
} | null {
  let s = raw.trim();
  if (!s) return null;

  // Unwrap \ce{...} wrappers (possibly nested around species or whole equation)
  s = s.replace(/\\ce\{([^{}]*)\}/g, "$1");
  s = s
    .replace(/\\text\{([^}]+)\}/g, "$1")
    .replace(/\\mathrm\{([^}]+)\}/g, "$1")
    .replace(/\\rightarrow|\\to|⟶|→|=>/g, "->")
    .replace(/_\{?(\d+)\}?/g, "$1")
    .replace(/\s+/g, " ")
    .trim();

  const sides = s.split("->");
  if (sides.length !== 2) return null;

  const parseSide = (side: string): string[] =>
    side
      .split("+")
      .map((term) => term.replace(/\s+/g, "").replace(/^1(?=[A-Z])/, ""))
      .filter(Boolean)
      .sort();

  const reactants = parseSide(sides[0]);
  const products = parseSide(sides[1]);
  if (reactants.length === 0 || products.length === 0) return null;
  return { reactants, products };
}

export function gradeChemicalEquation(
  studentInput: string,
  expectedEquation: string
): ChemicalGradeResult {
  const parsedStudent = normaliseChemicalEquation(studentInput);
  const parsedExpected = normaliseChemicalEquation(expectedEquation);

  if (!parsedStudent || !parsedExpected) {
    return {
      correct: false,
      status: "invalid_input",
      feedback:
        "Write a full chemical equation with reactants -> products (e.g. 2Mg + O2 -> 2MgO).",
      misconception_tag: "invalid-chemical-equation",
      matched_distractor: null,
      normalised_input: studentInput.trim(),
    };
  }

  const normStr = `${parsedStudent.reactants.join(" + ")} -> ${parsedStudent.products.join(" + ")}`;
  const sameReactants =
    parsedStudent.reactants.length === parsedExpected.reactants.length &&
    parsedStudent.reactants.every((r, i) => r === parsedExpected.reactants[i]);
  const sameProducts =
    parsedStudent.products.length === parsedExpected.products.length &&
    parsedStudent.products.every((p, i) => p === parsedExpected.products[i]);

  if (sameReactants && sameProducts) {
    return {
      correct: true,
      status: "correct",
      feedback: "Balanced chemical equation — spot on!",
      misconception_tag: null,
      matched_distractor: null,
      normalised_input: normStr,
    };
  }

  // Check if species match ignoring coefficients (meaning unbalanced stoichiometry!)
  const stripCoeff = (species: string) => species.replace(/^\d+/, "");
  const sSpeciesR = parsedStudent.reactants.map(stripCoeff).sort();
  const eSpeciesR = parsedExpected.reactants.map(stripCoeff).sort();
  const sSpeciesP = parsedStudent.products.map(stripCoeff).sort();
  const eSpeciesP = parsedExpected.products.map(stripCoeff).sort();

  const sameSpecies =
    sSpeciesR.join("|") === eSpeciesR.join("|") &&
    sSpeciesP.join("|") === eSpeciesP.join("|");

  return {
    correct: false,
    status: sameSpecies ? "wrong_form" : "incorrect",
    feedback: sameSpecies
      ? "Right chemical formulae, but check your balancing coefficients on both sides of the arrow!"
      : "Not quite — double-check the chemical formulae and balancing on each side of the arrow.",
    misconception_tag: sameSpecies
      ? "unbalanced-chemical-equation"
      : "wrong-chemical-formula",
    matched_distractor: null,
    normalised_input: normStr,
  };
}

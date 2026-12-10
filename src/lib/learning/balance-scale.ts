import { gradeChemicalEquation } from "@/lib/math/chemical";
import type { DemoTopic } from "@/lib/demo-data";
import type { GeneratedQuestion } from "@/lib/types";

export type BalanceGameMode = "maths" | "chemistry";

// ============================================================================
// PART A: MATHS LINEAR EQUATIONS BALANCE
// ============================================================================

export interface LinearPanState {
  leftX: number;
  leftC: number;
  rightX: number;
  rightC: number;
  /** Optional unexpanded outer bracket on LHS: bracketFactor * (leftX*x + leftC) */
  leftBracketFactor?: number;
  /** Optional denominator on LHS: (leftX*x + leftC) / leftDivisor */
  leftDivisor?: number;
}

export type EquationOpKind =
  | "add_const"
  | "add_x"
  | "div_both"
  | "mul_both"
  | "expand_left";

export interface EquationOperation {
  id: string;
  kind: EquationOpKind;
  value: number;
  label: string;
}

export interface MathsBalancePuzzle {
  id: string;
  topicSlug: string;
  yearGroup: 7 | 8 | 9;
  tier: 1 | 2 | 3;
  title: string;
  initial: LinearPanState;
  solutionX: number;
  optimalMoves: number;
  hint: string;
}

export interface ApplyOpResult {
  ok: boolean;
  nextState: LinearPanState;
  message: string;
  solved: boolean;
}

export const MATHS_BALANCE_PUZZLES: MathsBalancePuzzle[] = [
  {
    id: "bal-m-1",
    topicSlug: "y7-maths-linear-equations",
    yearGroup: 7,
    tier: 1,
    title: "Two-Step Warm-Up",
    initial: { leftX: 3, leftC: 5, rightX: 0, rightC: 17 },
    solutionX: 4,
    optimalMoves: 2,
    hint: "Undo +5 first by subtracting 5 from both pans, then divide both pans by 3.",
  },
  {
    id: "bal-m-2",
    topicSlug: "y7-maths-linear-equations",
    yearGroup: 7,
    tier: 1,
    title: "Negative Constant",
    initial: { leftX: 4, leftC: -7, rightX: 0, rightC: 13 },
    solutionX: 5,
    optimalMoves: 2,
    hint: "Add 7 to both sides to clear −7, then divide by 4.",
  },
  {
    id: "bal-m-3",
    topicSlug: "y7-maths-linear-equations",
    yearGroup: 7,
    tier: 1,
    title: "Negative Solution",
    initial: { leftX: 2, leftC: 9, rightX: 0, rightC: 3 },
    solutionX: -3,
    optimalMoves: 2,
    hint: "Subtract 9 from both sides (3 − 9 = −6), then divide by 2.",
  },
  {
    id: "bal-m-4",
    topicSlug: "y7-maths-linear-equations",
    yearGroup: 7,
    tier: 2,
    title: "Fraction Pan",
    initial: { leftX: 1, leftC: 3, rightX: 0, rightC: 7, leftDivisor: 2 },
    solutionX: 11,
    optimalMoves: 2,
    hint: "Multiply both sides by 2 first to clear the fraction bar, then subtract 3.",
  },
  {
    id: "bal-m-5",
    topicSlug: "y8-maths-algebra-expanding-equations-context",
    yearGroup: 8,
    tier: 2,
    title: "Unknowns on Both Pans",
    initial: { leftX: 5, leftC: 3, rightX: 2, rightC: 15 },
    solutionX: 4,
    optimalMoves: 3,
    hint: "Collect x on one side first by subtracting 2x from both pans!",
  },
  {
    id: "bal-m-6",
    topicSlug: "y8-maths-algebra-expanding-equations-context",
    yearGroup: 8,
    tier: 2,
    title: "Both Sides with Negatives",
    initial: { leftX: 7, leftC: -4, rightX: 3, rightC: 12 },
    solutionX: 4,
    optimalMoves: 3,
    hint: "Subtract 3x from both sides, add 4 to both sides, then divide by 4.",
  },
  {
    id: "bal-m-7",
    topicSlug: "y8-maths-algebra-expanding-equations-context",
    yearGroup: 8,
    tier: 3,
    title: "Bracket Pan",
    initial: { leftX: 1, leftC: 4, rightX: 0, rightC: 18, leftBracketFactor: 2 },
    solutionX: 5,
    optimalMoves: 2,
    hint: "Either divide both sides by 2 straight away, or expand 2(x + 4) into 2x + 8 first!",
  },
  {
    id: "bal-m-8",
    topicSlug: "y8-maths-algebra-expanding-equations-context",
    yearGroup: 8,
    tier: 3,
    title: "Brackets + Both Sides",
    initial: { leftX: 2, leftC: -3, rightX: 0, rightC: 15, leftBracketFactor: 3 },
    solutionX: 4,
    optimalMoves: 3,
    hint: "Divide both sides by 3 (15 ÷ 3 = 5) or expand to 6x − 9 = 15, then solve!",
  },
];

function formatLinearTerms(xCoeff: number, constant: number): string {
  const parts: string[] = [];
  if (xCoeff !== 0) {
    if (xCoeff === 1) parts.push("x");
    else if (xCoeff === -1) parts.push("−x");
    else parts.push(`${xCoeff < 0 ? `−${Math.abs(xCoeff)}` : xCoeff}x`);
  }
  if (constant !== 0 || parts.length === 0) {
    if (parts.length === 0) {
      parts.push(constant < 0 ? `−${Math.abs(constant)}` : String(constant));
    } else if (constant > 0) {
      parts.push(`+ ${constant}`);
    } else {
      parts.push(`− ${Math.abs(constant)}`);
    }
  }
  return parts.join(" ");
}

export function formatPanSide(state: LinearPanState, side: "left" | "right"): string {
  if (side === "right") {
    return formatLinearTerms(state.rightX, state.rightC);
  }
  const inner = formatLinearTerms(state.leftX, state.leftC);
  if (state.leftBracketFactor && state.leftBracketFactor !== 1) {
    return `${state.leftBracketFactor}(${inner})`;
  }
  if (state.leftDivisor && state.leftDivisor !== 1) {
    return `(${inner}) ÷ ${state.leftDivisor}`;
  }
  return inner;
}

export function formatFullEquation(state: LinearPanState): string {
  return `${formatPanSide(state, "left")} = ${formatPanSide(state, "right")}`;
}

export function isLinearEquationSolved(state: LinearPanState): boolean {
  if (state.leftBracketFactor && state.leftBracketFactor !== 1) return false;
  if (state.leftDivisor && state.leftDivisor !== 1) return false;

  const solvedLeft =
    state.leftX === 1 && state.leftC === 0 && state.rightX === 0;
  const solvedRight =
    state.rightX === 1 && state.rightC === 0 && state.leftX === 0;
  return solvedLeft || solvedRight;
}

export function applyEquationOperation(
  state: LinearPanState,
  op: EquationOperation
): ApplyOpResult {
  if (op.kind === "expand_left") {
    if (!state.leftBracketFactor) {
      return {
        ok: false,
        nextState: state,
        message: "No brackets to expand on the left pan.",
        solved: isLinearEquationSolved(state),
      };
    }
    const f = state.leftBracketFactor;
    const next: LinearPanState = {
      leftX: state.leftX * f,
      leftC: state.leftC * f,
      rightX: state.rightX,
      rightC: state.rightC,
    };
    return {
      ok: true,
      nextState: next,
      message: `Expanded the left pan: ${formatFullEquation(next)}`,
      solved: isLinearEquationSolved(next),
    };
  }

  if (op.kind === "mul_both") {
    if (op.value === 0) {
      return {
        ok: false,
        nextState: state,
        message: "Multiplying by 0 would wipe out both pans!",
        solved: false,
      };
    }
    if (state.leftDivisor && state.leftDivisor === op.value) {
      const next: LinearPanState = {
        leftX: state.leftX,
        leftC: state.leftC,
        rightX: state.rightX * op.value,
        rightC: state.rightC * op.value,
      };
      return {
        ok: true,
        nextState: next,
        message: `Multiplied both sides by ${op.value} to clear the denominator!`,
        solved: isLinearEquationSolved(next),
      };
    }
    const next: LinearPanState = {
      ...state,
      leftX: state.leftBracketFactor ? state.leftX : state.leftX * op.value,
      leftC: state.leftBracketFactor ? state.leftC : state.leftC * op.value,
      leftBracketFactor: state.leftBracketFactor
        ? state.leftBracketFactor * op.value
        : undefined,
      rightX: state.rightX * op.value,
      rightC: state.rightC * op.value,
    };
    return {
      ok: true,
      nextState: next,
      message: `Multiplied both sides by ${op.value}.`,
      solved: isLinearEquationSolved(next),
    };
  }

  if (op.kind === "div_both") {
    const d = op.value;
    if (d === 0) {
      return {
        ok: false,
        nextState: state,
        message: "Cannot divide by zero!",
        solved: false,
      };
    }

    if (state.leftBracketFactor && state.leftBracketFactor % d === 0) {
      if (state.rightX % d !== 0 || state.rightC % d !== 0) {
        return {
          ok: false,
          nextState: state,
          message: `Dividing ${formatPanSide(state, "right")} by ${d} gives a fraction — try expanding brackets first!`,
          solved: false,
        };
      }
      const nextFactor = state.leftBracketFactor / d;
      const next: LinearPanState = {
        leftX: state.leftX,
        leftC: state.leftC,
        rightX: state.rightX / d,
        rightC: state.rightC / d,
        ...(nextFactor !== 1 ? { leftBracketFactor: nextFactor } : {}),
      };
      return {
        ok: true,
        nextState: next,
        message: `Divided both sides by ${d} cleanly!`,
        solved: isLinearEquationSolved(next),
      };
    }

    if (state.leftDivisor) {
      return {
        ok: false,
        nextState: state,
        message: "Multiply by the denominator first to clear the fraction!",
        solved: false,
      };
    }

    const divisible =
      state.leftX % d === 0 &&
      state.leftC % d === 0 &&
      state.rightX % d === 0 &&
      state.rightC % d === 0;
    if (!divisible) {
      return {
        ok: false,
        nextState: state,
        message: `Dividing both sides by ${d} right now would create messy fractions — isolate the x term first!`,
        solved: false,
      };
    }

    const next: LinearPanState = {
      leftX: state.leftX / d,
      leftC: state.leftC / d,
      rightX: state.rightX / d,
      rightC: state.rightC / d,
    };
    return {
      ok: true,
      nextState: next,
      message: `Divided both pans by ${d}!`,
      solved: isLinearEquationSolved(next),
    };
  }

  // add_const / add_x require expanded, non-fractional LHS first
  if (state.leftBracketFactor || state.leftDivisor) {
    return {
      ok: false,
      nextState: state,
      message: state.leftBracketFactor
        ? "First expand the bracket (or divide by the number outside the bracket)!"
        : "First multiply both sides to clear the denominator!",
      solved: false,
    };
  }

  if (op.kind === "add_const") {
    const next: LinearPanState = {
      ...state,
      leftC: state.leftC + op.value,
      rightC: state.rightC + op.value,
    };
    const solved = isLinearEquationSolved(next);
    return {
      ok: true,
      nextState: next,
      message:
        op.value > 0
          ? `Added ${op.value} to both pans.`
          : `Subtracted ${Math.abs(op.value)} from both pans.`,
      solved,
    };
  }

  // add_x
  const next: LinearPanState = {
    ...state,
    leftX: state.leftX + op.value,
    rightX: state.rightX + op.value,
  };
  return {
    ok: true,
    nextState: next,
    message:
      op.value > 0
        ? `Added ${op.value}x to both pans.`
        : `Subtracted ${Math.abs(op.value)}x from both pans.`,
    solved: isLinearEquationSolved(next),
  };
}

/**
 * Generates contextual + plausible distractor operation chips for the current pan state
 * so the student actively chooses the right inverse operation (e.g. −5 vs +5, ÷3 vs ×3).
 */
export function buildAvailableOperations(state: LinearPanState): EquationOperation[] {
  const ops: EquationOperation[] = [];
  const seen = new Set<string>();
  const add = (kind: EquationOpKind, value: number, label: string) => {
    const id = `${kind}:${value}`;
    if (seen.has(id)) return;
    seen.add(id);
    ops.push({ id, kind, value, label });
  };

  if (state.leftBracketFactor && state.leftBracketFactor > 1) {
    add("expand_left", state.leftBracketFactor, "Expand brackets");
    add("div_both", state.leftBracketFactor, `÷ ${state.leftBracketFactor}`);
    add("mul_both", state.leftBracketFactor, `× ${state.leftBracketFactor}`);
  }

  if (state.leftDivisor && state.leftDivisor > 1) {
    add("mul_both", state.leftDivisor, `× ${state.leftDivisor}`);
    add("div_both", state.leftDivisor, `÷ ${state.leftDivisor}`);
  }

  if (state.leftC !== 0) {
    const absC = Math.abs(state.leftC);
    add("add_const", -absC, `− ${absC}`);
    add("add_const", absC, `+ ${absC}`);
  }
  if (state.rightC !== 0 && Math.abs(state.rightC) <= 12) {
    const absRC = Math.abs(state.rightC);
    add("add_const", -absRC, `− ${absRC}`);
  }

  if (state.rightX !== 0) {
    const absRX = Math.abs(state.rightX);
    add("add_x", -absRX, `− ${absRX}x`);
    add("add_x", absRX, `+ ${absRX}x`);
  }

  if (Math.abs(state.leftX) > 1 && !state.leftBracketFactor) {
    const absLX = Math.abs(state.leftX);
    add("div_both", absLX, `÷ ${absLX}`);
    add("mul_both", absLX, `× ${absLX}`);
    if (state.leftX < 0) {
      add("div_both", -absLX, `÷ (−${absLX})`);
    }
  } else if (state.leftX === -1) {
    add("div_both", -1, "÷ (−1)");
  }

  return ops;
}

// ============================================================================
// PART B: CHEMISTRY STOICHIOMETRY BALANCE (pairs with mhchem in grader.ts)
// ============================================================================

export interface ChemSpecies {
  formula: string; // e.g. "Mg", "O2", "MgO", "CaCO3"
  display: string; // e.g. "Mg", "O₂", "MgO", "CaCO₃"
  atoms: Record<string, number>;
  expectedCoeff: number;
}

export interface ChemBalancePuzzle {
  id: string;
  topicSlug: string;
  yearGroup: 7 | 8 | 9;
  title: string;
  reactionName: string;
  reactants: ChemSpecies[];
  products: ChemSpecies[];
  expectedMhchem: string;
  hint: string;
}

export interface ChemAtomBalance {
  elements: Array<{
    symbol: string;
    left: number;
    right: number;
    balanced: boolean;
  }>;
  leftTotalAtoms: number;
  rightTotalAtoms: number;
  allAtomsBalanced: boolean;
  isLowestRatio: boolean;
  isExactGraderMatch: boolean;
  mhchemString: string;
  feedback: string;
}

export const CHEM_BALANCE_PUZZLES: ChemBalancePuzzle[] = [
  {
    id: "bal-c-mgo",
    topicSlug: "y8-chem-reactions-energy",
    yearGroup: 8,
    title: "Burning Magnesium Ribbon",
    reactionName: "Magnesium + Oxygen → Magnesium oxide",
    reactants: [
      { formula: "Mg", display: "Mg", atoms: { Mg: 1 }, expectedCoeff: 2 },
      { formula: "O2", display: "O₂", atoms: { O: 2 }, expectedCoeff: 1 },
    ],
    products: [
      { formula: "MgO", display: "MgO", atoms: { Mg: 1, O: 1 }, expectedCoeff: 2 },
    ],
    expectedMhchem: "\\ce{2Mg + O2 -> 2MgO}",
    hint: "O₂ has 2 oxygen atoms on the left, so you need 2 MgO on the right — then match Mg!",
  },
  {
    id: "bal-c-h2o",
    topicSlug: "y8-chem-atoms-elements",
    yearGroup: 8,
    title: "Making Water",
    reactionName: "Hydrogen + Oxygen → Water",
    reactants: [
      { formula: "H2", display: "H₂", atoms: { H: 2 }, expectedCoeff: 2 },
      { formula: "O2", display: "O₂", atoms: { O: 2 }, expectedCoeff: 1 },
    ],
    products: [
      { formula: "H2O", display: "H₂O", atoms: { H: 2, O: 1 }, expectedCoeff: 2 },
    ],
    expectedMhchem: "\\ce{2H2 + O2 -> 2H2O}",
    hint: "Start by balancing O (put 2 in front of H₂O), then balance H (2 H₂ gives 4 H).",
  },
  {
    id: "bal-c-zn-hcl",
    topicSlug: "y7-chem-reactions-metals",
    yearGroup: 7,
    title: "Metal + Acid Fizz",
    reactionName: "Zinc + Hydrochloric acid → Zinc chloride + Hydrogen",
    reactants: [
      { formula: "Zn", display: "Zn", atoms: { Zn: 1 }, expectedCoeff: 1 },
      { formula: "HCl", display: "HCl", atoms: { H: 1, Cl: 1 }, expectedCoeff: 2 },
    ],
    products: [
      { formula: "ZnCl2", display: "ZnCl₂", atoms: { Zn: 1, Cl: 2 }, expectedCoeff: 1 },
      { formula: "H2", display: "H₂", atoms: { H: 2 }, expectedCoeff: 1 },
    ],
    expectedMhchem: "\\ce{Zn + 2HCl -> ZnCl2 + H2}",
    hint: "The right side needs 2 Cl atoms and 2 H atoms — one coefficient in front of HCl fixes both!",
  },
  {
    id: "bal-c-ch4",
    topicSlug: "y8-chem-reactions-energy",
    yearGroup: 8,
    title: "Complete Combustion of Methane",
    reactionName: "Methane + Oxygen → Carbon dioxide + Water",
    reactants: [
      { formula: "CH4", display: "CH₄", atoms: { C: 1, H: 4 }, expectedCoeff: 1 },
      { formula: "O2", display: "O₂", atoms: { O: 2 }, expectedCoeff: 2 },
    ],
    products: [
      { formula: "CO2", display: "CO₂", atoms: { C: 1, O: 2 }, expectedCoeff: 1 },
      { formula: "H2O", display: "H₂O", atoms: { H: 2, O: 1 }, expectedCoeff: 2 },
    ],
    expectedMhchem: "\\ce{CH4 + 2O2 -> CO2 + 2H2O}",
    hint: "Balance C first (1), then H (2 H₂O gives 4 H), then count all O atoms on the right (2 + 2 = 4 → 2 O₂).",
  },
  {
    id: "bal-c-nh3",
    topicSlug: "y9-chem-gcse-foundations-atomic",
    yearGroup: 9,
    title: "Haber Process (Ammonia)",
    reactionName: "Nitrogen + Hydrogen → Ammonia",
    reactants: [
      { formula: "N2", display: "N₂", atoms: { N: 2 }, expectedCoeff: 1 },
      { formula: "H2", display: "H₂", atoms: { H: 2 }, expectedCoeff: 3 },
    ],
    products: [
      { formula: "NH3", display: "NH₃", atoms: { N: 1, H: 3 }, expectedCoeff: 2 },
    ],
    expectedMhchem: "\\ce{N2 + 3H2 -> 2NH3}",
    hint: "N₂ has 2 nitrogen atoms so put 2 in front of NH₃ — that creates 6 H atoms, so you need 3 H₂!",
  },
  {
    id: "bal-c-fe-cl2",
    topicSlug: "y9-chem-gcse-periodic-table",
    yearGroup: 9,
    title: "Iron + Chlorine Gas",
    reactionName: "Iron + Chlorine → Iron(III) chloride",
    reactants: [
      { formula: "Fe", display: "Fe", atoms: { Fe: 1 }, expectedCoeff: 2 },
      { formula: "Cl2", display: "Cl₂", atoms: { Cl: 2 }, expectedCoeff: 3 },
    ],
    products: [
      { formula: "FeCl3", display: "FeCl₃", atoms: { Fe: 1, Cl: 3 }, expectedCoeff: 2 },
    ],
    expectedMhchem: "\\ce{2Fe + 3Cl2 -> 2FeCl3}",
    hint: "LCM of 2 and 3 for chlorine is 6: use 3 Cl₂ and 2 FeCl₃, then match Fe with 2!",
  },
  {
    id: "bal-c-na-h2o",
    topicSlug: "y8-chem-periodic-table",
    yearGroup: 8,
    title: "Group 1 Alkali Metal in Water",
    reactionName: "Sodium + Water → Sodium hydroxide + Hydrogen",
    reactants: [
      { formula: "Na", display: "Na", atoms: { Na: 1 }, expectedCoeff: 2 },
      { formula: "H2O", display: "H₂O", atoms: { H: 2, O: 1 }, expectedCoeff: 2 },
    ],
    products: [
      { formula: "NaOH", display: "NaOH", atoms: { Na: 1, O: 1, H: 1 }, expectedCoeff: 2 },
      { formula: "H2", display: "H₂", atoms: { H: 2 }, expectedCoeff: 1 },
    ],
    expectedMhchem: "\\ce{2Na + 2H2O -> 2NaOH + H2}",
    hint: "Right side has an odd number of H (1 + 2 = 3) — double NaOH to make H even (4), then match H₂O and Na!",
  },
  {
    id: "bal-c-rust",
    topicSlug: "y9-chem-gcse-metals-pure-substances",
    yearGroup: 9,
    title: "Oxidation of Iron (Rusting)",
    reactionName: "Iron + Oxygen → Iron(III) oxide",
    reactants: [
      { formula: "Fe", display: "Fe", atoms: { Fe: 1 }, expectedCoeff: 4 },
      { formula: "O2", display: "O₂", atoms: { O: 2 }, expectedCoeff: 3 },
    ],
    products: [
      { formula: "Fe2O3", display: "Fe₂O₃", atoms: { Fe: 2, O: 3 }, expectedCoeff: 2 },
    ],
    expectedMhchem: "\\ce{4Fe + 3O2 -> 2Fe2O3}",
    hint: "Balance oxygen with LCM(2, 3) = 6: use 3 O₂ and 2 Fe₂O₃. That gives 4 Fe atoms on the right!",
  },
];

function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

export function evaluateChemBalance(
  puzzle: ChemBalancePuzzle,
  reactantCoeffs: number[],
  productCoeffs: number[]
): ChemAtomBalance {
  const leftCounts: Record<string, number> = {};
  const rightCounts: Record<string, number> = {};
  const elementOrder: string[] = [];

  const register = (sym: string) => {
    if (!elementOrder.includes(sym)) elementOrder.push(sym);
  };

  puzzle.reactants.forEach((sp, i) => {
    const c = Math.max(1, reactantCoeffs[i] ?? 1);
    for (const [sym, count] of Object.entries(sp.atoms)) {
      register(sym);
      leftCounts[sym] = (leftCounts[sym] ?? 0) + count * c;
    }
  });

  puzzle.products.forEach((sp, i) => {
    const c = Math.max(1, productCoeffs[i] ?? 1);
    for (const [sym, count] of Object.entries(sp.atoms)) {
      register(sym);
      rightCounts[sym] = (rightCounts[sym] ?? 0) + count * c;
    }
  });

  const elements = elementOrder.map((symbol) => {
    const left = leftCounts[symbol] ?? 0;
    const right = rightCounts[symbol] ?? 0;
    return { symbol, left, right, balanced: left === right };
  });

  const leftTotalAtoms = elements.reduce((s, e) => s + e.left, 0);
  const rightTotalAtoms = elements.reduce((s, e) => s + e.right, 0);
  const allAtomsBalanced = elements.every((e) => e.balanced);

  const allCoeffs = [...reactantCoeffs, ...productCoeffs];
  const commonFactor = allCoeffs.reduce((acc, n) => gcd(acc, n));
  const isLowestRatio = commonFactor === 1;

  const formatSide = (species: ChemSpecies[], coeffs: number[]) =>
    species
      .map((sp, i) => {
        const c = coeffs[i] ?? 1;
        return `${c === 1 ? "" : c}${sp.formula}`;
      })
      .join(" + ");

  const mhchemString = `\\ce{${formatSide(puzzle.reactants, reactantCoeffs)} -> ${formatSide(
    puzzle.products,
    productCoeffs
  )}}`;

  const graderRes = gradeChemicalEquation(mhchemString, puzzle.expectedMhchem);
  const isExactGraderMatch = graderRes.correct && allAtomsBalanced && isLowestRatio;

  let feedback = "Adjust coefficients until every element matches on both pans.";
  if (isExactGraderMatch) {
    feedback = "Balanced in equilibrium & verified by Keystage mhchem grader!";
  } else if (allAtomsBalanced && !isLowestRatio) {
    feedback = `Atoms match on both sides — now divide all coefficients by ${commonFactor} for the simplest whole-number ratio!`;
  } else {
    const unbalanced = elements.filter((e) => !e.balanced);
    if (unbalanced.length > 0) {
      feedback = `Still unbalanced: ${unbalanced
        .map((e) => `${e.symbol} (${e.left} vs ${e.right})`)
        .join(", ")}.`;
    }
  }

  return {
    elements,
    leftTotalAtoms,
    rightTotalAtoms,
    allAtomsBalanced,
    isLowestRatio,
    isExactGraderMatch,
    mhchemString,
    feedback,
  };
}

export function createBalanceScaleAttemptQuestion(
  mode: BalanceGameMode,
  puzzle: MathsBalancePuzzle | ChemBalancePuzzle,
  topics: DemoTopic[]
): { topicId: string; question: GeneratedQuestion } {
  const subjectSlug = mode === "maths" ? "ks3-maths" : "ks3-science";
  const matchedTopic =
    topics.find((t) => t.slug === puzzle.topicSlug) ??
    topics.find((t) => t.subject_slug === subjectSlug) ??
    topics[0];

  const isMaths = mode === "maths";
  const mPuzzle = puzzle as MathsBalancePuzzle;
  const cPuzzle = puzzle as ChemBalancePuzzle;

  const question: GeneratedQuestion = {
    id: `bal-${puzzle.id}`,
    primary_skill_slug: matchedTopic?.slug ?? puzzle.topicSlug,
    secondary_skill_slugs: [],
    question_type: "free_response",
    difficulty: puzzle.yearGroup === 7 ? 1 : puzzle.yearGroup === 8 ? 2 : 3,
    calculator_allowed: false,
    command_word: isMaths ? "Solve" : "Balance",
    mark_value: 2,
    template_id: `balance_scale:${puzzle.id}`,
    template_params_json: { mode },
    prompt_markdown: isMaths
      ? `Balance the Scale (${mPuzzle.title}): Solve ${formatFullEquation(mPuzzle.initial)}`
      : `Balance the Scale (${cPuzzle.title}): Balance ${cPuzzle.reactionName}`,
    diagram_spec: null,
    answer_spec: {
      check_mode: isMaths ? "numeric" : "algebraic",
      expected_latex: isMaths ? String(mPuzzle.solutionX) : cPuzzle.expectedMhchem,
    },
    worked_solution_steps: [{ step_number: 1, explanation: puzzle.hint }],
    faded_step_indices: [],
    distractors_json: [],
    hint_principle: puzzle.hint,
    source: "seed",
    status: "verified_auto",
  };

  return {
    topicId: matchedTopic?.id ?? `${subjectSlug}::${puzzle.topicSlug}`,
    question,
  };
}

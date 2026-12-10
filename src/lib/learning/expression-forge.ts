import type { GradeResult, LiveExpressionEvaluation } from "@/lib/math/grader";
import type { DemoTopic } from "@/lib/demo-data";
import type { GeneratedQuestion } from "@/lib/types";

export type ForgeCategory =
  | "all"
  | "bidmas_negatives"
  | "fractions_indices"
  | "algebra_forge"
  | "binary_hex";

export type ForgeYearFilter = "all" | 7 | 8 | 9;

export interface ForgeTile {
  id: string;
  label: string;
  latex: string;
  kind: "operand" | "operator" | "bracket";
  /** For binary/hex byte mode, numeric bit weight (128, 64, 32, ...) */
  bitWeight?: number;
}

export interface ExpressionForgePuzzle {
  id: string;
  category: Exclude<ForgeCategory, "all">;
  subjectSlug: "ks3-maths" | "ks3-computing";
  topicSlug: string;
  yearGroup: 7 | 8 | 9;
  title: string;
  prompt: string;
  targetDisplay: string;
  targetLatex: string;
  checkMode: "numeric" | "algebraic";
  operandTiles: ForgeTile[];
  operatorTiles: ForgeTile[];
  minOperands: number;
  hint: string;
  sampleSolutionLatex: string;
  sampleSolutionDisplay: string;
  /** Optional binary/hex target metadata for live 8-bit register readout */
  binaryMeta?: {
    targetByte: number;
    targetBinary: string;
    targetHex: string;
  };
}

export interface ForgeLiveEvaluation {
  validSyntax: boolean;
  isTargetHit: boolean;
  operandsUsed: number;
  meetsMinOperands: boolean;
  latex: string;
  displayText: string;
  evaluatedDisplay: string | null;
  numericValue: number | null;
  distanceFromTarget: number | null;
  feedback: string;
  /** For binary/hex mode, current 8-bit binary and hex strings when value is 0..255 integer */
  liveBinary?: string;
  liveHex?: string;
}

const STANDARD_OPERATORS: ForgeTile[] = [
  { id: "op-plus", label: "+", latex: "+", kind: "operator" },
  { id: "op-minus", label: "−", latex: "-", kind: "operator" },
  { id: "op-times", label: "×", latex: "\\times", kind: "operator" },
  { id: "op-div", label: "÷", latex: "\\div", kind: "operator" },
  { id: "br-open", label: "(", latex: "(", kind: "bracket" },
  { id: "br-close", label: ")", latex: ")", kind: "bracket" },
];

const ALGEBRA_OPERATORS: ForgeTile[] = [
  { id: "op-plus", label: "+", latex: "+", kind: "operator" },
  { id: "op-minus", label: "−", latex: "-", kind: "operator" },
  { id: "op-times", label: "×", latex: "\\times", kind: "operator" },
  { id: "br-open", label: "(", latex: "(", kind: "bracket" },
  { id: "br-close", label: ")", latex: ")", kind: "bracket" },
];

const BINARY_OPERATORS: ForgeTile[] = [
  { id: "op-plus", label: "+", latex: "+", kind: "operator" },
  { id: "op-minus", label: "−", latex: "-", kind: "operator" },
  { id: "op-times", label: "×", latex: "\\times", kind: "operator" },
  { id: "br-open", label: "(", latex: "(", kind: "bracket" },
  { id: "br-close", label: ")", latex: ")", kind: "bracket" },
];

function opTile(id: string, label: string, latex?: string, bitWeight?: number): ForgeTile {
  return {
    id,
    label,
    latex: latex ?? label,
    kind: "operand",
    ...(typeof bitWeight === "number" ? { bitWeight } : {}),
  };
}

export function formatByteBinary(n: number): string {
  const clamped = Math.max(0, Math.min(255, Math.round(n)));
  return clamped.toString(2).padStart(8, "0");
}

export function formatByteHex(n: number): string {
  const clamped = Math.max(0, Math.min(255, Math.round(n)));
  return `0x${clamped.toString(16).toUpperCase().padStart(2, "0")}`;
}

export const EXPRESSION_FORGE_PUZZLES: ExpressionForgePuzzle[] = [
  // =========================================================================
  // 1. BIDMAS & NEGATIVE NUMBERS
  // =========================================================================
  {
    id: "ef-bidmas-24",
    category: "bidmas_negatives",
    subjectSlug: "ks3-maths",
    topicSlug: "y7-maths-number-system-primes",
    yearGroup: 7,
    title: "Bracket Boost to 24",
    prompt: "Use brackets and BIDMAS priority to forge an expression equal to 24.",
    targetDisplay: "24",
    targetLatex: "24",
    checkMode: "numeric",
    operandTiles: [
      opTile("t1", "2"),
      opTile("t2", "3"),
      opTile("t3", "5"),
      opTile("t4", "6"),
      opTile("t5", "10"),
    ],
    operatorTiles: STANDARD_OPERATORS,
    minOperands: 2,
    hint: "Try adding two numbers inside brackets first, then multiplying by 3.",
    sampleSolutionLatex: "(5 + 3) \\times 3",
    sampleSolutionDisplay: "(6 + 2) × 3",
  },
  {
    id: "ef-bidmas-neg-14",
    category: "bidmas_negatives",
    subjectSlug: "ks3-maths",
    topicSlug: "y7-maths-number-system-primes",
    yearGroup: 7,
    title: "Negative Surge (−14)",
    prompt: "Combine negative and positive tiles to hit exactly −14.",
    targetDisplay: "−14",
    targetLatex: "-14",
    checkMode: "numeric",
    operandTiles: [
      opTile("t1", "-4", "(-4)"),
      opTile("t2", "5"),
      opTile("t3", "6"),
      opTile("t4", "-2", "(-2)"),
      opTile("t5", "3"),
    ],
    operatorTiles: STANDARD_OPERATORS,
    minOperands: 2,
    hint: "Multiplying (−4) by 5 gives −20 — what do you add to reach −14?",
    sampleSolutionLatex: "(-4) \\times 5 + 6",
    sampleSolutionDisplay: "(−4) × 5 + 6",
  },
  {
    id: "ef-bidmas-42",
    category: "bidmas_negatives",
    subjectSlug: "ks3-maths",
    topicSlug: "y7-maths-number-system-primes",
    yearGroup: 7,
    title: "Countdown Classic: 42",
    prompt: "Forge 42 using at least two of the tiles below.",
    targetDisplay: "42",
    targetLatex: "42",
    checkMode: "numeric",
    operandTiles: [
      opTile("t1", "4"),
      opTile("t2", "7"),
      opTile("t3", "9"),
      opTile("t4", "3"),
      opTile("t5", "8"),
      opTile("t6", "2"),
    ],
    operatorTiles: STANDARD_OPERATORS,
    minOperands: 2,
    hint: "7 × 6 = 42, and you can build 6 inside brackets from 9 − 3 or 8 − 2!",
    sampleSolutionLatex: "7 \\times (9 - 3)",
    sampleSolutionDisplay: "7 × (9 − 3)",
  },
  {
    id: "ef-bidmas-double-neg",
    category: "bidmas_negatives",
    subjectSlug: "ks3-maths",
    topicSlug: "y7-maths-number-system-primes",
    yearGroup: 7,
    title: "Double Negative Flip (31)",
    prompt: "Remember: multiplying or subtracting negatives flips the sign! Hit 31.",
    targetDisplay: "31",
    targetLatex: "31",
    checkMode: "numeric",
    operandTiles: [
      opTile("t1", "-5", "(-5)"),
      opTile("t2", "-7", "(-7)"),
      opTile("t3", "4"),
      opTile("t4", "3"),
      opTile("t5", "-2", "(-2)"),
    ],
    operatorTiles: STANDARD_OPERATORS,
    minOperands: 2,
    hint: "(−5) × (−7) = +35. Now subtract 4!",
    sampleSolutionLatex: "(-5) \\times (-7) - 4",
    sampleSolutionDisplay: "(−5) × (−7) − 4",
  },
  {
    id: "ef-bidmas-75",
    category: "bidmas_negatives",
    subjectSlug: "ks3-maths",
    topicSlug: "y7-maths-number-system-primes",
    yearGroup: 8,
    title: "Countdown Big Target: 75",
    prompt: "Forge 75 with clean BIDMAS brackets.",
    targetDisplay: "75",
    targetLatex: "75",
    checkMode: "numeric",
    operandTiles: [
      opTile("t1", "12"),
      opTile("t2", "3"),
      opTile("t3", "5"),
      opTile("t4", "4"),
      opTile("t5", "9"),
      opTile("t6", "2"),
    ],
    operatorTiles: STANDARD_OPERATORS,
    minOperands: 2,
    hint: "15 × 5 = 75 — can you make 15 inside brackets using 12 and 3?",
    sampleSolutionLatex: "(12 + 3) \\times 5",
    sampleSolutionDisplay: "(12 + 3) × 5",
  },

  // =========================================================================
  // 2. FRACTIONS & INDICES
  // =========================================================================
  {
    id: "ef-frac-5-6",
    category: "fractions_indices",
    subjectSlug: "ks3-maths",
    topicSlug: "y7-maths-fractions-decimals-percentages",
    yearGroup: 7,
    title: "Fraction Forge: 5/6",
    prompt: "Combine fraction tiles to hit exactly 5/6.",
    targetDisplay: "$\\frac{5}{6}$",
    targetLatex: "\\frac{5}{6}",
    checkMode: "numeric",
    operandTiles: [
      opTile("t1", "1/2", "\\frac{1}{2}"),
      opTile("t2", "1/3", "\\frac{1}{3}"),
      opTile("t3", "1/4", "\\frac{1}{4}"),
      opTile("t4", "2/3", "\\frac{2}{3}"),
      opTile("t5", "1/6", "\\frac{1}{6}"),
    ],
    operatorTiles: STANDARD_OPERATORS,
    minOperands: 2,
    hint: "Think common denominator 6: 3/6 + 2/6 = 5/6 (or 2/3 + 1/6).",
    sampleSolutionLatex: "\\frac{1}{2} + \\frac{1}{3}",
    sampleSolutionDisplay: "1/2 + 1/3",
  },
  {
    id: "ef-frac-three-halves",
    category: "fractions_indices",
    subjectSlug: "ks3-maths",
    topicSlug: "y7-maths-fractions-decimals-percentages",
    yearGroup: 8,
    title: "Reciprocal Jump: 3/2",
    prompt: "Use fraction division or addition to build exactly 3/2 (1.5).",
    targetDisplay: "$\\frac{3}{2}$",
    targetLatex: "\\frac{3}{2}",
    checkMode: "numeric",
    operandTiles: [
      opTile("t1", "3/4", "\\frac{3}{4}"),
      opTile("t2", "1/2", "\\frac{1}{2}"),
      opTile("t3", "2"),
      opTile("t4", "1/4", "\\frac{1}{4}"),
      opTile("t5", "3"),
    ],
    operatorTiles: STANDARD_OPERATORS,
    minOperands: 2,
    hint: "Dividing 3/4 by 1/2 is the same as multiplying 3/4 by 2!",
    sampleSolutionLatex: "\\frac{3}{4} \\div \\frac{1}{2}",
    sampleSolutionDisplay: "3/4 ÷ 1/2",
  },
  {
    id: "ef-indices-17",
    category: "fractions_indices",
    subjectSlug: "ks3-maths",
    topicSlug: "y8-maths-indices-standard-form",
    yearGroup: 8,
    title: "Powers Forge: 17",
    prompt: "Combine index tiles (powers) to forge 17.",
    targetDisplay: "17",
    targetLatex: "17",
    checkMode: "numeric",
    operandTiles: [
      opTile("t1", "2³", "2^{3}"),
      opTile("t2", "3²", "3^{2}"),
      opTile("t3", "5²", "5^{2}"),
      opTile("t4", "2⁴", "2^{4}"),
      opTile("t5", "4⁰", "4^{0}"),
    ],
    operatorTiles: STANDARD_OPERATORS,
    minOperands: 2,
    hint: "2³ = 8 and 3² = 9, or remember that anything to the power 0 is 1 (2⁴ + 4⁰)!",
    sampleSolutionLatex: "2^{3} + 3^{2}",
    sampleSolutionDisplay: "2³ + 3²",
  },
  {
    id: "ef-indices-100",
    category: "fractions_indices",
    subjectSlug: "ks3-maths",
    topicSlug: "y8-maths-indices-standard-form",
    yearGroup: 8,
    title: "Century of Powers: 100",
    prompt: "Hit 100 using index tiles and brackets.",
    targetDisplay: "100",
    targetLatex: "100",
    checkMode: "numeric",
    operandTiles: [
      opTile("t1", "5²", "5^{2}"),
      opTile("t2", "2²", "2^{2}"),
      opTile("t3", "3³", "3^{3}"),
      opTile("t4", "2³", "2^{3}"),
      opTile("t5", "4"),
    ],
    operatorTiles: STANDARD_OPERATORS,
    minOperands: 2,
    hint: "5² = 25 and 2² = 4 — multiply them together!",
    sampleSolutionLatex: "5^{2} \\times 2^{2}",
    sampleSolutionDisplay: "5² × 2²",
  },
  {
    id: "ef-indices-neg-y9",
    category: "fractions_indices",
    subjectSlug: "ks3-maths",
    topicSlug: "y9-maths-indices-surds-counting",
    yearGroup: 9,
    title: "Negative & Fractional Indices: 9/2",
    prompt: "Combine fractional & negative index tiles to reach 9/2 (4.5).",
    targetDisplay: "$\\frac{9}{2}$",
    targetLatex: "\\frac{9}{2}",
    checkMode: "numeric",
    operandTiles: [
      opTile("t1", "2⁻¹", "2^{-1}"),
      opTile("t2", "16^(1/2)", "16^{\\frac{1}{2}}"),
      opTile("t3", "27^(1/3)", "27^{\\frac{1}{3}}"),
      opTile("t4", "3²", "3^{2}"),
      opTile("t5", "2"),
    ],
    operatorTiles: STANDARD_OPERATORS,
    minOperands: 2,
    hint: "16^(1/2) = 4 and 2⁻¹ = 1/2 — add them (or take 3² × 2⁻¹)!",
    sampleSolutionLatex: "16^{\\frac{1}{2}} + 2^{-1}",
    sampleSolutionDisplay: "16^(1/2) + 2⁻¹",
  },

  // =========================================================================
  // 3. ALGEBRA FORGE (Verified Symbolically by Compute Engine!)
  // =========================================================================
  {
    id: "ef-alg-6x-12",
    category: "algebra_forge",
    subjectSlug: "ks3-maths",
    topicSlug: "y7-maths-algebra-basics",
    yearGroup: 7,
    title: "Algebraic Forge: 6x + 12",
    prompt: "Build an expression algebraically equivalent to 6x + 12 (factored or expanded!).",
    targetDisplay: "$6x + 12$",
    targetLatex: "6x + 12",
    checkMode: "algebraic",
    operandTiles: [
      opTile("t1", "3"),
      opTile("t2", "2x"),
      opTile("t3", "4"),
      opTile("t4", "2"),
      opTile("t5", "x"),
    ],
    operatorTiles: ALGEBRA_OPERATORS,
    minOperands: 2,
    hint: "Factor out 3: 3 × (2x + 4) expands to 6x + 12!",
    sampleSolutionLatex: "3 \\times (2x + 4)",
    sampleSolutionDisplay: "3 × (2x + 4)",
  },
  {
    id: "ef-alg-5x-7",
    category: "algebra_forge",
    subjectSlug: "ks3-maths",
    topicSlug: "y8-maths-algebra-expanding-equations-context",
    yearGroup: 8,
    title: "Collect & Expand: 5x − 7",
    prompt: "Forge an algebraic expression equivalent to 5x − 7.",
    targetDisplay: "$5x - 7$",
    targetLatex: "5x - 7",
    checkMode: "algebraic",
    operandTiles: [
      opTile("t1", "3"),
      opTile("t2", "2x"),
      opTile("t3", "1"),
      opTile("t4", "x"),
      opTile("t5", "4"),
    ],
    operatorTiles: ALGEBRA_OPERATORS,
    minOperands: 2,
    hint: "Try 3 × (2x − 1) = 6x − 3, then subtract x and subtract 4!",
    sampleSolutionLatex: "3 \\times (2x - 1) - x - 4",
    sampleSolutionDisplay: "3 × (2x − 1) − x − 4",
  },
  {
    id: "ef-alg-quad-x2-5x-6",
    category: "algebra_forge",
    subjectSlug: "ks3-maths",
    topicSlug: "y9-maths-quadratics-algebra",
    yearGroup: 9,
    title: "Quadratic Forge: x² + 5x + 6",
    prompt: "Multiply brackets to forge an expression equivalent to x² + 5x + 6.",
    targetDisplay: "$x^{2} + 5x + 6$",
    targetLatex: "x^{2} + 5x + 6",
    checkMode: "algebraic",
    operandTiles: [
      opTile("t1", "x"),
      opTile("t2", "x"),
      opTile("t3", "2"),
      opTile("t4", "3"),
      opTile("t5", "5"),
    ],
    operatorTiles: ALGEBRA_OPERATORS,
    minOperands: 3,
    hint: "Two numbers that multiply to 6 and add to 5 are 2 and 3: (x + 2) × (x + 3)!",
    sampleSolutionLatex: "(x + 2) \\times (x + 3)",
    sampleSolutionDisplay: "(x + 2) × (x + 3)",
  },
  {
    id: "ef-alg-diff-squares",
    category: "algebra_forge",
    subjectSlug: "ks3-maths",
    topicSlug: "y9-maths-quadratics-algebra",
    yearGroup: 9,
    title: "Difference of Two Squares: x² − 9",
    prompt: "Forge an expression equivalent to x² − 9 using brackets.",
    targetDisplay: "$x^{2} - 9$",
    targetLatex: "x^{2} - 9",
    checkMode: "algebraic",
    operandTiles: [
      opTile("t1", "x"),
      opTile("t2", "x"),
      opTile("t3", "3"),
      opTile("t4", "3"),
      opTile("t5", "9"),
    ],
    operatorTiles: ALGEBRA_OPERATORS,
    minOperands: 3,
    hint: "Use the difference of two squares pattern: (x + 3) × (x − 3).",
    sampleSolutionLatex: "(x + 3) \\times (x - 3)",
    sampleSolutionDisplay: "(x + 3) × (x − 3)",
  },

  // =========================================================================
  // 4. BINARY & HEX BYTE FORGE (KS3 Computing)
  // =========================================================================
  {
    id: "ef-bin-45",
    category: "binary_hex",
    subjectSlug: "ks3-computing",
    topicSlug: "y8-cs-binary-data-representation",
    yearGroup: 8,
    title: "Byte Forge: 45 (0x2D)",
    prompt: "Tap binary place-value tiles to build the 8-bit byte for denary 45 (hex 0x2D).",
    targetDisplay: "45 (0x2D)",
    targetLatex: "45",
    checkMode: "numeric",
    operandTiles: [
      opTile("b64", "64", "64", 64),
      opTile("b32", "32", "32", 32),
      opTile("b16", "16", "16", 16),
      opTile("b8", "8", "8", 8),
      opTile("b4", "4", "4", 4),
      opTile("b1", "1", "1", 1),
    ],
    operatorTiles: BINARY_OPERATORS,
    minOperands: 2,
    hint: "32 fits inside 45 (leaving 13). Then 8 + 4 + 1 = 13 → 00101101₂!",
    sampleSolutionLatex: "32 + 8 + 4 + 1",
    sampleSolutionDisplay: "32 + 8 + 4 + 1",
    binaryMeta: {
      targetByte: 45,
      targetBinary: "00101101",
      targetHex: "0x2D",
    },
  },
  {
    id: "ef-bin-170",
    category: "binary_hex",
    subjectSlug: "ks3-computing",
    topicSlug: "y8-cs-binary-data-representation",
    yearGroup: 8,
    title: "Alternating Byte: 0xAA (170)",
    prompt: "Forge the classic alternating-bit byte 0xAA (denary 170) from power-of-2 bit weights!",
    targetDisplay: "0xAA (170)",
    targetLatex: "170",
    checkMode: "numeric",
    operandTiles: [
      opTile("b128", "128", "128", 128),
      opTile("b64", "64", "64", 64),
      opTile("b32", "32", "32", 32),
      opTile("b16", "16", "16", 16),
      opTile("b8", "8", "8", 8),
      opTile("b2", "2", "2", 2),
    ],
    operatorTiles: BINARY_OPERATORS,
    minOperands: 2,
    hint: "Hex A is 10 (8 + 2). High nibble 10×16 = 160 (128 + 32); low nibble = 10 (8 + 2).",
    sampleSolutionLatex: "128 + 32 + 8 + 2",
    sampleSolutionDisplay: "128 + 32 + 8 + 2",
    binaryMeta: {
      targetByte: 170,
      targetBinary: "10101010",
      targetHex: "0xAA",
    },
  },
  {
    id: "ef-bin-ascii-a",
    category: "binary_hex",
    subjectSlug: "ks3-computing",
    topicSlug: "y8-cs-binary-data-representation",
    yearGroup: 8,
    title: "ASCII Letter 'G': 71 (0x47)",
    prompt: "Forge ASCII 71 ('G', hex 0x47) using binary place values.",
    targetDisplay: "0x47 (71)",
    targetLatex: "71",
    checkMode: "numeric",
    operandTiles: [
      opTile("b64", "64", "64", 64),
      opTile("b32", "32", "32", 32),
      opTile("b8", "8", "8", 8),
      opTile("b4", "4", "4", 4),
      opTile("b2", "2", "2", 2),
      opTile("b1", "1", "1", 1),
    ],
    operatorTiles: BINARY_OPERATORS,
    minOperands: 2,
    hint: "64 gets you within 7 of 71 — and 4 + 2 + 1 = 7 (or 64 + 8 − 1)!",
    sampleSolutionLatex: "64 + 4 + 2 + 1",
    sampleSolutionDisplay: "64 + 4 + 2 + 1",
    binaryMeta: {
      targetByte: 71,
      targetBinary: "01000111",
      targetHex: "0x47",
    },
  },
  {
    id: "ef-hex-c3",
    category: "binary_hex",
    subjectSlug: "ks3-computing",
    topicSlug: "y8-cs-binary-data-representation",
    yearGroup: 8,
    title: "Hex Nibble Byte: 0xC3 (195)",
    prompt: "Forge hex 0xC3 (where C = 12 in hex, so 12×16 + 3 = 195).",
    targetDisplay: "0xC3 (195)",
    targetLatex: "195",
    checkMode: "numeric",
    operandTiles: [
      opTile("b128", "128", "128", 128),
      opTile("b64", "64", "64", 64),
      opTile("b16", "16", "16", 16),
      opTile("b12", "12", "12"),
      opTile("b2", "2", "2", 2),
      opTile("b1", "1", "1", 1),
    ],
    operatorTiles: BINARY_OPERATORS,
    minOperands: 2,
    hint: "Either use 128 + 64 + 2 + 1 OR hex place values 12 × 16 + 2 + 1!",
    sampleSolutionLatex: "128 + 64 + 2 + 1",
    sampleSolutionDisplay: "128 + 64 + 2 + 1",
    binaryMeta: {
      targetByte: 195,
      targetBinary: "11000011",
      targetHex: "0xC3",
    },
  },
];

// Fix sampleSolutionLatex on ef-bidmas-24 to use available tiles (6, 2, 3)
EXPRESSION_FORGE_PUZZLES[0].sampleSolutionLatex = "(6 + 2) \\times 3";

export function filterForgePuzzles(options: {
  category: ForgeCategory;
  yearFilter: ForgeYearFilter;
}): ExpressionForgePuzzle[] {
  return EXPRESSION_FORGE_PUZZLES.filter((p) => {
    if (options.category !== "all" && p.category !== options.category) return false;
    if (options.yearFilter !== "all" && p.yearGroup !== options.yearFilter) return false;
    return true;
  });
}

/**
 * Checks whether a sequence of tapped tiles forms syntactically clean expression tokens
 * (forbids concatenating two operand tiles back-to-back like "2" "4" -> "24").
 */
export function validateTileSequence(tiles: ForgeTile[]): {
  ok: boolean;
  reason?: string;
} {
  if (tiles.length === 0) {
    return { ok: false, reason: "Tap tiles below to forge your expression." };
  }

  let depth = 0;
  for (let i = 0; i < tiles.length; i++) {
    const cur = tiles[i];
    const prev = i > 0 ? tiles[i - 1] : null;

    if (cur.kind === "bracket") {
      if (cur.latex === "(") {
        depth++;
      } else {
        depth--;
        if (depth < 0) {
          return { ok: false, reason: "Closing bracket ) has no matching (." };
        }
        if (prev && prev.kind === "operator") {
          return { ok: false, reason: "Add a value before closing )." };
        }
        if (prev && prev.latex === "(") {
          return { ok: false, reason: "Brackets cannot be empty." };
        }
      }
    }

    if (cur.kind === "operand" && prev && prev.kind === "operand") {
      return {
        ok: false,
        reason: "Place an operator (+, −, ×, ÷) between value tiles.",
      };
    }

    if (cur.kind === "operator" && prev && prev.kind === "operator") {
      return { ok: false, reason: "Two operators cannot sit side-by-side." };
    }

    if (cur.kind === "operator" && i === 0 && cur.latex !== "-") {
      return { ok: false, reason: "Start with a value tile or opening bracket." };
    }

    if (cur.kind === "operator" && prev && prev.latex === "(" && cur.latex !== "-") {
      return { ok: false, reason: "Place a value right after (." };
    }
  }

  if (depth !== 0) {
    return { ok: false, reason: `Close ${depth} open bracket${depth > 1 ? "s" : ""}.` };
  }

  const last = tiles[tiles.length - 1];
  if (last.kind === "operator" || last.latex === "(") {
    return { ok: false, reason: "Finish your expression with a value tile or )." };
  }

  return { ok: true };
}

export function tilesToLatex(tiles: ForgeTile[]): string {
  return tiles
    .map((t, idx) => {
      if (idx === 0) return t.latex;
      const prev = tiles[idx - 1];
      // Implicit multiplication for `3(` or `)(` or `)x`
      const needsTimes =
        (prev.kind === "operand" && t.latex === "(") ||
        (prev.latex === ")" && t.latex === "(") ||
        (prev.latex === ")" && t.kind === "operand");
      return needsTimes ? `\\times ${t.latex}` : t.latex;
    })
    .join(" ");
}

export function tilesToDisplay(tiles: ForgeTile[]): string {
  return tiles.map((t) => t.label).join(" ");
}

/**
 * Builds the live Expression Forge readout from a /api/grade response
 * (verified server-side by @cortex-js/compute-engine in grader.ts).
 */
export function buildForgeEvaluationFromGrade(
  tiles: ForgeTile[],
  puzzle: ExpressionForgePuzzle,
  grade: GradeResult,
  live: LiveExpressionEvaluation
): ForgeLiveEvaluation {
  const operandsUsed = tiles.filter((t) => t.kind === "operand").length;
  const meetsMinOperands = operandsUsed >= puzzle.minOperands;
  const latex = tilesToLatex(tiles);
  const displayText = tilesToDisplay(tiles);

  if (!live.valid) {
    return {
      validSyntax: false,
      isTargetHit: false,
      operandsUsed,
      meetsMinOperands,
      latex,
      displayText,
      evaluatedDisplay: null,
      numericValue: null,
      distanceFromTarget: null,
      feedback: "Incomplete expression — check brackets and operators.",
    };
  }

  let liveBinary: string | undefined;
  let liveHex: string | undefined;
  if (
    puzzle.binaryMeta &&
    live.numeric_value !== null &&
    Math.abs(live.numeric_value - Math.round(live.numeric_value)) < 1e-9
  ) {
    const rounded = Math.round(live.numeric_value);
    if (rounded >= 0 && rounded <= 255) {
      liveBinary = formatByteBinary(rounded);
      liveHex = formatByteHex(rounded);
    }
  }

  if (grade.correct && !meetsMinOperands) {
    return {
      validSyntax: true,
      isTargetHit: false,
      operandsUsed,
      meetsMinOperands: false,
      latex,
      displayText,
      evaluatedDisplay: live.evaluated_display,
      numericValue: live.numeric_value,
      distanceFromTarget: 0,
      feedback: `Use at least ${puzzle.minOperands} value tiles to forge the target!`,
      liveBinary,
      liveHex,
    };
  }

  if (grade.correct) {
    return {
      validSyntax: true,
      isTargetHit: true,
      operandsUsed,
      meetsMinOperands: true,
      latex,
      displayText,
      evaluatedDisplay: live.evaluated_display,
      numericValue: live.numeric_value,
      distanceFromTarget: 0,
      feedback:
        puzzle.checkMode === "algebraic"
          ? "Exact algebraic match verified by Compute Engine!"
          : "Bullseye! Exact target forged!",
      liveBinary,
      liveHex,
    };
  }

  let feedback = "Not quite there yet — tweak your tiles or brackets!";
  const dist = live.distance_from_target;
  if (dist !== null && Number.isFinite(dist)) {
    const dStr =
      Math.abs(dist - Math.round(dist)) < 1e-9
        ? String(Math.round(dist))
        : dist.toFixed(2);
    feedback =
      dist <= 3
        ? `So close — just ${dStr} away from the target!`
        : `${dStr} away from the target.`;
  }

  return {
    validSyntax: true,
    isTargetHit: false,
    operandsUsed,
    meetsMinOperands,
    latex,
    displayText,
    evaluatedDisplay: live.evaluated_display,
    numericValue: live.numeric_value,
    distanceFromTarget: dist,
    feedback,
    liveBinary,
    liveHex,
  };
}

export function createExpressionForgeAttemptQuestion(
  puzzle: ExpressionForgePuzzle,
  topics: DemoTopic[]
): { topicId: string; question: GeneratedQuestion } {
  const matchedTopic =
    topics.find((t) => t.slug === puzzle.topicSlug) ??
    topics.find((t) => t.subject_slug === puzzle.subjectSlug) ??
    topics[0];

  const question: GeneratedQuestion = {
    id: `ef-${puzzle.id}`,
    primary_skill_slug: matchedTopic?.slug ?? puzzle.topicSlug,
    secondary_skill_slugs: [],
    question_type: "free_response",
    difficulty: puzzle.yearGroup === 7 ? 1 : puzzle.yearGroup === 8 ? 2 : 3,
    calculator_allowed: false,
    command_word: "Forge",
    mark_value: 2,
    template_id: `expression_forge:${puzzle.id}`,
    template_params_json: { category: puzzle.category, target: puzzle.targetLatex },
    prompt_markdown: `Expression Forge (${puzzle.title}): ${puzzle.prompt}`,
    diagram_spec: null,
    answer_spec: {
      check_mode: puzzle.checkMode,
      expected_latex: puzzle.targetLatex,
    },
    worked_solution_steps: [
      {
        step_number: 1,
        explanation: `One valid expression is ${puzzle.sampleSolutionDisplay}.`,
        expected_expression: puzzle.sampleSolutionLatex,
      },
    ],
    faded_step_indices: [],
    distractors_json: [],
    hint_principle: puzzle.hint,
    source: "seed",
    status: "verified_auto",
  };

  return {
    topicId: matchedTopic?.id ?? `${puzzle.subjectSlug}::${puzzle.topicSlug}`,
    question,
  };
}

import { ComputeEngine } from "@cortex-js/compute-engine";
import type { AnswerSpec, Distractor } from "@/lib/types";
import { extractUnit, getUnitConversionFactor, lookupUnit } from "./units";

export type GradeStatus =
  | "correct"
  | "incorrect"
  | "missing_unit"
  | "wrong_unit"
  | "wrong_form"
  | "unsimplified"
  | "rounding_error"
  | "invalid_input";

export interface GradeResult {
  correct: boolean;
  status: GradeStatus;
  feedback: string;
  misconception_tag: string | null;
  matched_distractor: Distractor | null;
  normalised_input: string;
}

let ceSingleton: ComputeEngine | null = null;

export function getComputeEngine(): ComputeEngine {
  if (!ceSingleton) {
    ceSingleton = new ComputeEngine();
    ceSingleton.timeLimit = 200;
  }
  return ceSingleton;
}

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

function gcdAll(nums: number[]): number {
  return nums.reduce((acc, n) => gcd(acc, n));
}

/**
 * Normalises student LaTeX / plain text into clean LaTeX for Compute Engine.
 * Handles mixed numbers (1\frac{1}{2}, 1 1/2), Unicode operators, and optional "x = " prefix.
 */
export function normaliseLatex(
  raw: string,
  options?: { stripVariableAssignment?: boolean }
): string {
  let s = raw.trim();
  if (!s) return "";

  // Unicode & MathLive LaTeX idioms -> standard Compute Engine LaTeX
  s = s
    .replace(/\\placeholder\{\}/g, "")
    .replace(/\\displaystyle/g, "")
    .replace(/\\dfrac\{/g, "\\frac{")
    .replace(/\\tfrac\{/g, "\\frac{")
    .replace(/\\[,;:!]/g, " ")
    .replace(/\\\s+/g, " ")
    .replace(/\\%/g, "%")
    .replace(/×/g, "\\times ")
    .replace(/÷/g, "\\div ")
    .replace(/−/g, "-")
    .replace(/–/g, "-")
    .replace(/≤/g, "\\le ")
    .replace(/≥/g, "\\ge ")
    .replace(/π/g, "\\pi ")
    .replace(/\\left/g, "")
    .replace(/\\right/g, "")
    .replace(/\s+/g, " ")
    .trim();

  // Strip optional leading "x = " when grading a scalar solution
  if (options?.stripVariableAssignment) {
    const assignMatch = s.match(/^[a-zA-Z]\s*=\s*(.+)$/);
    if (assignMatch) {
      s = assignMatch[1].trim();
    }
  }

  // Handle LaTeX mixed numbers: e.g. "1\frac{1}{2}" or "-2 \frac{3}{4}"
  // Replace with "(1+\frac{1}{2})" or "-(2+\frac{3}{4})" so Compute Engine doesn't multiply!
  s = s.replace(
    /(^|[\s(=+\-])(-?)(\d+)\s*\\frac\{(\d+)\}\{(\d+)\}/g,
    (_m, lead, sign, whole, num, den) =>
      `${lead}${sign}(${whole}+\\frac{${num}}{${den}})`
  );

  // Handle plain-text mixed numbers: e.g. "1 1/2" or "-2 3/4"
  s = s.replace(
    /(^|[\s(=+\-])(-?)(\d+)\s+(\d+)\/(\d+)/g,
    (_m, lead, sign, whole, num, den) =>
      `${lead}${sign}(${whole}+\\frac{${num}}{${den}})`
  );

  // Handle plain fractions like "3/4" -> "\frac{3}{4}" when standalone
  s = s.replace(/(^|[\s(=+\-,])(\d+)\/(\d+)/g, "$1\\frac{$2}{$3}");

  return s.trim();
}

function toNumericValue(ce: ComputeEngine, latex: string): number | null {
  try {
    const expr = ce.parse(latex);
    if (expr.errors.length > 0) return null;
    const numeric = expr.N();
    const val = numeric.valueOf();
    if (typeof val === "number" && Number.isFinite(val)) return val;
    return null;
  } catch {
    return null;
  }
}

function formatSignificantFigures(n: number, sf: number): number {
  return Number(n.toPrecision(sf));
}

function countDecimalPlaces(rawExpr: string): number | null {
  const cleaned = rawExpr.replace(/\s+/g, "");
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) return null;
  const parts = cleaned.split(".");
  return parts.length === 2 ? parts[1].length : 0;
}

/**
 * Checks whether an uncanonicalised AST node contains an unexpanded Multiply(..., Add/Subtract(...))
 */
function hasUnexpandedBrackets(json: unknown): boolean {
  if (!Array.isArray(json) || json.length === 0) return false;
  const [op, ...args] = json;
  if (op === "Multiply" || op === "InvisibleOperator") {
    const hasSumFactor = args.some((a) => containsTopAddSub(a));
    if (hasSumFactor && args.length >= 2) return true;
  }
  return args.some((a) => hasUnexpandedBrackets(a));
}

function containsTopAddSub(node: unknown): boolean {
  if (!Array.isArray(node) || node.length === 0) return false;
  const [op, ...args] = node;
  if (op === "Add" || op === "Subtract") return true;
  if (op === "Delimiter" && args.length > 0) return containsTopAddSub(args[0]);
  return false;
}

function unwrapDelimiter(node: unknown): unknown {
  let cur = node;
  while (Array.isArray(cur) && cur[0] === "Delimiter" && cur.length >= 2) {
    cur = cur[1];
  }
  return cur;
}

/**
 * Extracts integer coefficients of a linear sum like ["Add", ["Multiply", 2, "x"], 4]
 * to detect incomplete factorisation such as 2(2x + 4) instead of 4(x + 2).
 */
function extractInnerLinearCoefficients(node: unknown): number[] | null {
  const unwrapped = unwrapDelimiter(node);
  if (!Array.isArray(unwrapped)) return null;
  const [op, ...args] = unwrapped;
  if (op !== "Add" && op !== "Subtract") return null;

  const coeffs: number[] = [];
  for (const term of args) {
    const t = unwrapDelimiter(term);
    if (typeof t === "number" && Number.isInteger(t)) {
      coeffs.push(Math.abs(t));
    } else if (typeof t === "string") {
      coeffs.push(1);
    } else if (Array.isArray(t) && t[0] === "Negate" && typeof t[1] === "number") {
      coeffs.push(Math.abs(t[1]));
    } else if (
      Array.isArray(t) &&
      (t[0] === "Multiply" || t[0] === "InvisibleOperator")
    ) {
      const numFactor = t.slice(1).find((x) => typeof x === "number");
      if (typeof numFactor === "number" && Number.isInteger(numFactor)) {
        coeffs.push(Math.abs(numFactor));
      } else {
        coeffs.push(1);
      }
    } else {
      return null;
    }
  }
  return coeffs.length >= 2 ? coeffs : null;
}

function checkFactorisedForm(
  ce: ComputeEngine,
  studentLatex: string
): { ok: boolean; reason?: string } {
  const raw = ce.parse(studentLatex, { canonical: false }).json;
  const top = unwrapDelimiter(raw);
  if (!Array.isArray(top)) {
    return { ok: false, reason: "Expression is not in factorised form." };
  }
  const [op, ...args] = top;

  // Accept Multiply, InvisibleOperator (e.g. 2(x+3)), Power (e.g. (x+1)^2), or Negate(Multiply(...))
  const effectiveNode = op === "Negate" ? unwrapDelimiter(args[0]) : top;
  if (!Array.isArray(effectiveNode)) {
    return { ok: false, reason: "Expression must be written as a product of factors." };
  }
  const [effOp, ...effArgs] = effectiveNode;
  if (effOp !== "Multiply" && effOp !== "InvisibleOperator" && effOp !== "Power") {
    return {
      ok: false,
      reason: "Your expression is equivalent, but it isn't factorised (write it using brackets).",
    };
  }

  // Ensure no inner bracket still has a common numeric factor > 1 (e.g. 2(2x + 4))
  for (const arg of effArgs) {
    const coeffs = extractInnerLinearCoefficients(arg);
    if (coeffs && gcdAll(coeffs) > 1) {
      return {
        ok: false,
        reason: "Good start, but it isn't fully factorised—take out the highest common factor!",
      };
    }
  }

  return { ok: true };
}

function checkSimplifiedFractionForm(
  ce: ComputeEngine,
  studentLatex: string,
  expectedValue: number
): { ok: boolean; reason?: string } {
  const raw = unwrapDelimiter(ce.parse(studentLatex, { canonical: false }).json);

  // If expected is an integer, reject unsimplified fractions like 6/3
  if (Number.isInteger(expectedValue)) {
    if (Array.isArray(raw) && (raw[0] === "Divide" || raw[0] === "Rational")) {
      return { ok: false, reason: "Your fraction simplifies to a whole number!" };
    }
    return { ok: true };
  }

  // Reject decimal answers when simplified_fraction is explicitly requested
  if (typeof raw === "number" || (Array.isArray(raw) && raw[0] === "Negate" && typeof raw[1] === "number")) {
    return { ok: false, reason: "Give your answer as a simplified fraction rather than a decimal." };
  }

  // Check raw Divide/Rational numerator and denominator for coprimality
  const target = Array.isArray(raw) && raw[0] === "Negate" ? unwrapDelimiter(raw[1]) : raw;
  if (Array.isArray(target) && (target[0] === "Divide" || target[0] === "Rational")) {
    const num = Number(target[1]);
    const den = Number(target[2]);
    if (Number.isInteger(num) && Number.isInteger(den)) {
      if (den <= 0) return { ok: false, reason: "Write the denominator as a positive whole number." };
      if (gcd(num, den) > 1) {
        return {
          ok: false,
          reason: "Equivalent value, but your fraction isn't in its simplest form yet.",
        };
      }
      return { ok: true };
    }
  }

  return { ok: true };
}

function checkStandardForm(studentLatex: string): { ok: boolean; reason?: string } {
  // Match a \times 10^{n} or a * 10^n
  const cleaned = studentLatex.replace(/\s+/g, "");
  const m = cleaned.match(/^(-?\d+(?:\.\d+)?)(?:\\times|\*|\\cdot)10\^\{?(-?\d+)\}?$/);
  if (!m) {
    return {
      ok: false,
      reason: "Write your answer in standard form: a × 10ⁿ where 1 ≤ a < 10.",
    };
  }
  const mantissa = Math.abs(Number(m[1]));
  if (!(mantissa >= 1 && mantissa < 10)) {
    return {
      ok: false,
      reason: `Close! In standard form the first number (${m[1]}) must be at least 1 and less than 10.`,
    };
  }
  return { ok: true };
}

function parseInequality(s: string): { lhs: string; op: "<" | "<=" | ">" | ">="; rhs: string } | null {
  const norm = s
    .replace(/\\leq|\\le|≤/g, "<=")
    .replace(/\\geq|\\ge|≥/g, ">=")
    .replace(/\\lt/g, "<")
    .replace(/\\gt/g, ">");

  const m = norm.match(/^(.+?)(<=|>=|<|>)(.+)$/);
  if (!m) return null;
  return { lhs: m[1].trim(), op: m[2] as "<" | "<=" | ">" | ">=", rhs: m[3].trim() };
}

function flipInequalityOp(op: "<" | "<=" | ">" | ">="): "<" | "<=" | ">" | ">=" {
  switch (op) {
    case "<":
      return ">";
    case "<=":
      return ">=";
    case ">":
      return "<";
    case ">=":
      return "<=";
  }
}

function parseCoordinate(s: string): [string, string] | null {
  const m = s.trim().match(/^\(\s*([^,]+)\s*,\s*([^,]+)\s*\)$/);
  if (!m) return null;
  return [m[1].trim(), m[2].trim()];
}

function parseRatio(s: string): number[] | null {
  const parts = s.split(":").map((p) => p.trim());
  if (parts.length < 2) return null;
  const nums = parts.map(Number);
  if (nums.some((n) => !Number.isFinite(n) || n <= 0)) return null;
  return nums;
}

/**
 * Matches a wrong student answer deterministically against known misconception distractors.
 * Saves an AI call whenever a student falls into a classic KS3 trap.
 */
export function matchDistractor(
  studentExprLatex: string,
  distractors: Distractor[]
): Distractor | null {
  if (!distractors.length || !studentExprLatex) return null;
  const ce = getComputeEngine();
  try {
    const studentBoxed = ce.parse(studentExprLatex);
    if (studentBoxed.errors.length > 0) return null;

    for (const d of distractors) {
      const distNorm = normaliseLatex(d.latex);
      const distBoxed = ce.parse(distNorm);
      if (distBoxed.errors.length > 0) continue;
      if (studentBoxed.isEqual(distBoxed) === true) {
        return d;
      }
      // Numeric fallback for decimal approximations
      const sv = toNumericValue(ce, studentExprLatex);
      const dv = toNumericValue(ce, distNorm);
      if (sv !== null && dv !== null && Math.abs(sv - dv) <= 1e-9) {
        return d;
      }
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Main deterministic KS3 Maths & Science grader.
 */
export function gradeAnswer(
  rawStudentInput: string,
  spec: AnswerSpec,
  distractors: Distractor[] = []
): GradeResult {
  const ce = getComputeEngine();
  const trimmed = rawStudentInput.trim();

  if (!trimmed) {
    return {
      correct: false,
      status: "invalid_input",
      feedback: "Enter an answer before checking.",
      misconception_tag: null,
      matched_distractor: null,
      normalised_input: "",
    };
  }

  // Handle units only when expected answer has a unit (prevents mistaking algebraic "2m" for metres)
  let studentCore = trimmed;
  let unitScale = 1;
  let missingUnit = false;
  let wrongUnitFeedback: string | null = null;

  const expectedUnitDef = lookupUnit(spec.unit);
  if (expectedUnitDef) {
    const extracted = extractUnit(trimmed);
    studentCore = extracted.expressionLatex;

    if (!extracted.unitDef) {
      if (spec.require_unit) {
        missingUnit = true;
      }
    } else {
      const factor = getUnitConversionFactor(extracted.unitDef, expectedUnitDef);
      if (factor === null) {
        wrongUnitFeedback = `Check your units—expected a unit compatible with ${expectedUnitDef.canonical}, not ${extracted.unitDef.canonical}.`;
      } else {
        unitScale = factor;
      }
    }
  }

  const stripAssign =
    spec.check_mode === "numeric" ||
    spec.check_mode === "simplified_fraction" ||
    spec.check_mode === "standard_form";

  const normStudent = normaliseLatex(studentCore, {
    stripVariableAssignment: stripAssign,
  });
  const normExpected = normaliseLatex(spec.expected_latex, {
    stripVariableAssignment: stripAssign,
  });

  if (wrongUnitFeedback) {
    return {
      correct: false,
      status: "wrong_unit",
      feedback: wrongUnitFeedback,
      misconception_tag: "wrong-unit",
      matched_distractor: null,
      normalised_input: normStudent,
    };
  }

  const buildIncorrect = (
    status: GradeStatus = "incorrect",
    defaultFeedback = "Not quite—check your working and try again."
  ): GradeResult => {
    const matched = matchDistractor(normStudent, distractors);
    return {
      correct: false,
      status,
      feedback: matched?.feedback ?? defaultFeedback,
      misconception_tag: matched?.misconception_tag ?? null,
      matched_distractor: matched,
      normalised_input: normStudent,
    };
  };

  try {
    switch (spec.check_mode) {
      case "numeric": {
        const expectedVal = toNumericValue(ce, normExpected);
        const studentValRaw = toNumericValue(ce, normStudent);
        if (expectedVal === null || studentValRaw === null) {
          return buildIncorrect("invalid_input", "Could not read that as a number—check your formatting.");
        }

        const studentVal = studentValRaw * unitScale;
        const tol = spec.tolerance ?? 1e-9;

        // Decimal places / significant figures checks
        let matchesValue = Math.abs(studentVal - expectedVal) <= tol;
        if (!matchesValue && spec.decimal_places !== undefined) {
          const factor = 10 ** spec.decimal_places;
          const roundedExpected = Math.round(expectedVal * factor) / factor;
          if (Math.abs(studentVal - roundedExpected) <= 1e-9) {
            matchesValue = true;
          }
        }
        if (!matchesValue && spec.significant_figures !== undefined) {
          const roundedExpected = formatSignificantFigures(
            expectedVal,
            spec.significant_figures
          );
          if (Math.abs(studentVal - roundedExpected) <= 1e-9) {
            matchesValue = true;
          }
        }

        if (matchesValue) {
          // If decimal_places specified, check they actually rounded (not over-precise)
          if (spec.decimal_places !== undefined) {
            const dp = countDecimalPlaces(normStudent);
            if (dp !== null && dp > spec.decimal_places) {
              return {
                correct: false,
                status: "rounding_error",
                feedback: `Almost! Round your answer to ${spec.decimal_places} decimal place${spec.decimal_places === 1 ? "" : "s"}.`,
                misconception_tag: "rounding-precision",
                matched_distractor: null,
                normalised_input: normStudent,
              };
            }
          }

          if (missingUnit) {
            return {
              correct: false,
              status: "missing_unit",
              feedback: `Right number! Don't forget to include the unit (${expectedUnitDef?.canonical}).`,
              misconception_tag: "missing-unit",
              matched_distractor: null,
              normalised_input: normStudent,
            };
          }

          return {
            correct: true,
            status: "correct",
            feedback: "Spot on!",
            misconception_tag: null,
            matched_distractor: null,
            normalised_input: normStudent,
          };
        }

        return buildIncorrect();
      }

      case "algebraic": {
        const sExpr = ce.parse(normStudent);
        const eExpr = ce.parse(normExpected);
        if (sExpr.errors.length > 0) {
          return buildIncorrect("invalid_input", "Could not read that algebraic expression.");
        }
        if (sExpr.isEqual(eExpr) === true) {
          return {
            correct: true,
            status: "correct",
            feedback: "Spot on!",
            misconception_tag: null,
            matched_distractor: null,
            normalised_input: normStudent,
          };
        }
        return buildIncorrect();
      }

      case "factorised": {
        const sExpr = ce.parse(normStudent);
        const eExpr = ce.parse(normExpected);
        if (sExpr.errors.length > 0) {
          return buildIncorrect("invalid_input", "Could not read that expression.");
        }
        if (sExpr.isEqual(eExpr) !== true) {
          return buildIncorrect();
        }
        const form = checkFactorisedForm(ce, normStudent);
        if (!form.ok) {
          return {
            correct: false,
            status: "wrong_form",
            feedback: form.reason ?? "Write your answer in fully factorised form.",
            misconception_tag: "incomplete-or-unfactorised",
            matched_distractor: null,
            normalised_input: normStudent,
          };
        }
        return {
          correct: true,
          status: "correct",
          feedback: "Fully factorised—nice work!",
          misconception_tag: null,
          matched_distractor: null,
          normalised_input: normStudent,
        };
      }

      case "expanded": {
        const sExpr = ce.parse(normStudent);
        const eExpr = ce.parse(normExpected);
        if (sExpr.errors.length > 0) {
          return buildIncorrect("invalid_input", "Could not read that expression.");
        }
        if (sExpr.isEqual(eExpr) !== true) {
          return buildIncorrect();
        }
        const raw = ce.parse(normStudent, { canonical: false }).json;
        if (hasUnexpandedBrackets(raw)) {
          return {
            correct: false,
            status: "wrong_form",
            feedback: "Equivalent expression, but make sure you expand all brackets completely.",
            misconception_tag: "unexpanded-brackets",
            matched_distractor: null,
            normalised_input: normStudent,
          };
        }
        return {
          correct: true,
          status: "correct",
          feedback: "Expanded cleanly!",
          misconception_tag: null,
          matched_distractor: null,
          normalised_input: normStudent,
        };
      }

      case "simplified_fraction": {
        const expectedVal = toNumericValue(ce, normExpected);
        const studentVal = toNumericValue(ce, normStudent);
        if (expectedVal === null || studentVal === null) {
          return buildIncorrect("invalid_input", "Enter your answer as a fraction (e.g. 3/4).");
        }
        if (Math.abs(studentVal - expectedVal) > 1e-9) {
          return buildIncorrect();
        }
        const form = checkSimplifiedFractionForm(ce, normStudent, expectedVal);
        if (!form.ok) {
          return {
            correct: false,
            status: "unsimplified",
            feedback: form.reason ?? "Simplify your fraction completely.",
            misconception_tag: "unsimplified-fraction",
            matched_distractor: null,
            normalised_input: normStudent,
          };
        }
        return {
          correct: true,
          status: "correct",
          feedback: "Spot on—simplest form!",
          misconception_tag: null,
          matched_distractor: null,
          normalised_input: normStudent,
        };
      }

      case "standard_form": {
        const expectedVal = toNumericValue(ce, normExpected);
        const studentVal = toNumericValue(ce, normStudent);
        if (expectedVal === null || studentVal === null) {
          return buildIncorrect("invalid_input", "Use standard form like 3.4 × 10^5.");
        }
        if (Math.abs(studentVal - expectedVal) > Math.max(1e-9, Math.abs(expectedVal) * 1e-9)) {
          return buildIncorrect();
        }
        const form = checkStandardForm(normStudent);
        if (!form.ok) {
          return {
            correct: false,
            status: "wrong_form",
            feedback: form.reason ?? "Write your answer in standard form (a × 10ⁿ with 1 ≤ a < 10).",
            misconception_tag: "invalid-standard-form",
            matched_distractor: null,
            normalised_input: normStudent,
          };
        }
        return {
          correct: true,
          status: "correct",
          feedback: "Spot on standard form!",
          misconception_tag: null,
          matched_distractor: null,
          normalised_input: normStudent,
        };
      }

      case "inequality": {
        const sIneq = parseInequality(normStudent);
        const eIneq = parseInequality(normExpected);
        if (!sIneq || !eIneq) {
          return buildIncorrect("invalid_input", "Enter an inequality such as x > 4.");
        }
        const directMatch =
          sIneq.op === eIneq.op &&
          ce.parse(sIneq.lhs).isEqual(ce.parse(eIneq.lhs)) === true &&
          ce.parse(sIneq.rhs).isEqual(ce.parse(eIneq.rhs)) === true;

        const flippedMatch =
          sIneq.op === flipInequalityOp(eIneq.op) &&
          ce.parse(sIneq.lhs).isEqual(ce.parse(eIneq.rhs)) === true &&
          ce.parse(sIneq.rhs).isEqual(ce.parse(eIneq.lhs)) === true;

        if (directMatch || flippedMatch) {
          return {
            correct: true,
            status: "correct",
            feedback: "Correct inequality!",
            misconception_tag: null,
            matched_distractor: null,
            normalised_input: normStudent,
          };
        }
        return buildIncorrect();
      }

      case "coordinate": {
        const sc = parseCoordinate(normStudent);
        const ec = parseCoordinate(normExpected);
        if (!sc || !ec) {
          return buildIncorrect("invalid_input", "Write coordinates in brackets, e.g. (3, -5).");
        }
        const sx = toNumericValue(ce, sc[0]);
        const sy = toNumericValue(ce, sc[1]);
        const ex = toNumericValue(ce, ec[0]);
        const ey = toNumericValue(ce, ec[1]);
        if (sx === null || sy === null || ex === null || ey === null) {
          return buildIncorrect("invalid_input", "Could not read coordinate values.");
        }
        if (Math.abs(sx - ex) <= 1e-9 && Math.abs(sy - ey) <= 1e-9) {
          return {
            correct: true,
            status: "correct",
            feedback: "Exact coordinates!",
            misconception_tag: null,
            matched_distractor: null,
            normalised_input: normStudent,
          };
        }
        return buildIncorrect();
      }

      case "ratio": {
        const sr = parseRatio(normStudent);
        const er = parseRatio(normExpected);
        if (!sr || !er || sr.length !== er.length) {
          return buildIncorrect("invalid_input", "Write your ratio with colons, e.g. 2:3.");
        }
        const scale = sr[0] / er[0];
        const equivalent = sr.every((val, i) => Math.abs(val / er[i] - scale) <= 1e-9);
        if (!equivalent) return buildIncorrect();

        const isIntegers = sr.every((v) => Number.isInteger(v));
        if (!isIntegers || gcdAll(sr) > 1) {
          return {
            correct: false,
            status: "unsimplified",
            feedback: "Equivalent ratio, but simplify it to whole numbers in lowest terms.",
            misconception_tag: "unsimplified-ratio",
            matched_distractor: null,
            normalised_input: normStudent,
          };
        }
        return {
          correct: true,
          status: "correct",
          feedback: "Simplified ratio—spot on!",
          misconception_tag: null,
          matched_distractor: null,
          normalised_input: normStudent,
        };
      }

      case "multiple_roots": {
        const splitRoots = (str: string) =>
          str
            .split(/\s*(?:,|;|or|and)\s*/i)
            .map((part) => normaliseLatex(part, { stripVariableAssignment: true }))
            .filter(Boolean)
            .map((part) => toNumericValue(ce, part));

        const sRoots = splitRoots(normStudent);
        const eRoots = splitRoots(normExpected);
        if (sRoots.some((r) => r === null) || eRoots.some((r) => r === null)) {
          return buildIncorrect("invalid_input", "Separate multiple answers with a comma, e.g. 3, -2.");
        }
        if (sRoots.length !== eRoots.length) return buildIncorrect();

        const sortedS = [...(sRoots as number[])].sort((a, b) => a - b);
        const sortedE = [...(eRoots as number[])].sort((a, b) => a - b);
        const allMatch = sortedS.every((val, i) => Math.abs(val - sortedE[i]) <= 1e-9);
        if (allMatch) {
          return {
            correct: true,
            status: "correct",
            feedback: "Found every solution!",
            misconception_tag: null,
            matched_distractor: null,
            normalised_input: normStudent,
          };
        }
        return buildIncorrect();
      }
    }
  } catch {
    return buildIncorrect("invalid_input", "Could not evaluate that answer—check for missing brackets.");
  }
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
): GradeResult {
  const parsedStudent = normaliseChemicalEquation(studentInput);
  const parsedExpected = normaliseChemicalEquation(expectedEquation);

  if (!parsedStudent || !parsedExpected) {
    return {
      correct: false,
      status: "invalid_input",
      feedback: "Write a full chemical equation with reactants -> products (e.g. 2Mg + O2 -> 2MgO).",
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

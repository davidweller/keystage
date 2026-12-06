import { GeneratedQuestionSchema, type GeneratedQuestion } from "@/lib/types";
import { getComputeEngine, gradeAnswer, normaliseLatex } from "@/lib/math/grader";

export interface VerificationGateResult {
  passed: boolean;
  status: "verified_auto" | "draft";
  issues: string[];
  question?: GeneratedQuestion;
}

/**
 * Automated Verification Gate for AI-generated Maths & Science questions (PRD Section 12.5).
 * 1. Validates strict Zod schema (including implemented diagram_spec types & parameter bounds).
 * 2. Self-checks expected_latex via Compute Engine (ensuring it parses and satisfies its own check_mode).
 * 3. Checks final worked_solution_steps expected_expression matches answer_spec.expected_latex.
 * 4. Asserts NO distractor in distractors_json is mathematically equivalent to expected_latex.
 */
export function runVerificationGate(rawCandidate: unknown): VerificationGateResult {
  const issues: string[] = [];

  const parsed = GeneratedQuestionSchema.safeParse(rawCandidate);
  if (!parsed.success) {
    return {
      passed: false,
      status: "draft",
      issues: parsed.error.issues.map(
        (i) => `Schema error at "${i.path.join(".")}": ${i.message}`
      ),
    };
  }

  const question = parsed.data;
  const ce = getComputeEngine();
  const { answer_spec } = question;

  // Check 1: Expected answer must pass its own grader check!
  const expectedWithUnit =
    answer_spec.require_unit && answer_spec.unit
      ? `${answer_spec.expected_latex} ${answer_spec.unit}`
      : answer_spec.expected_latex;

  const selfCheck = gradeAnswer(expectedWithUnit, answer_spec, []);
  if (!selfCheck.correct) {
    issues.push(
      `Expected answer "${answer_spec.expected_latex}" failed self-verification (${selfCheck.status}: ${selfCheck.feedback}).`
    );
  }

  // Check 2: Final worked step with expected_expression must agree with answer_spec
  const stepsWithExpr = question.worked_solution_steps.filter(
    (s) => s.expected_expression && s.expected_expression.trim().length > 0
  );
  if (stepsWithExpr.length > 0) {
    const finalStep = stepsWithExpr[stepsWithExpr.length - 1];
    const finalStepExpr = finalStep.expected_expression!;
    const finalStepWithUnit =
      answer_spec.require_unit && answer_spec.unit
        ? `${finalStepExpr} ${answer_spec.unit}`
        : finalStepExpr;

    const stepCheck = gradeAnswer(finalStepWithUnit, answer_spec, []);
    if (!stepCheck.correct) {
      issues.push(
        `Final worked step expression "${finalStepExpr}" disagrees with expected_latex "${answer_spec.expected_latex}".`
      );
    }
  }

  // Check 3: No distractor may be mathematically equivalent to expected_latex
  const expectedBoxed = ce.parse(
    normaliseLatex(answer_spec.expected_latex, { stripVariableAssignment: true })
  );

  for (const distractor of question.distractors_json) {
    const distCheck = gradeAnswer(distractor.latex, answer_spec, []);
    if (distCheck.correct) {
      issues.push(
        `Distractor "${distractor.latex}" is graded as correct (equivalent to expected "${answer_spec.expected_latex}").`
      );
      continue;
    }

    // Also reject mathematically equal distractors even if in a different form (e.g. 0.5 vs 1/2)
    try {
      const distBoxed = ce.parse(
        normaliseLatex(distractor.latex, { stripVariableAssignment: true })
      );
      if (
        expectedBoxed.errors.length === 0 &&
        distBoxed.errors.length === 0 &&
        expectedBoxed.isEqual(distBoxed) === true
      ) {
        issues.push(
          `Distractor "${distractor.latex}" is mathematically equal to expected "${answer_spec.expected_latex}".`
        );
      }
    } catch {
      // Non-algebraic modes (ratio, coordinate) already checked above
    }
  }

  const passed = issues.length === 0;
  return {
    passed,
    status: passed ? "verified_auto" : "draft",
    issues,
    question: {
      ...question,
      status: passed ? "verified_auto" : "draft",
    },
  };
}

import { describe, expect, it } from "vitest";
import {
  evaluateExpressionWithComputeEngine,
  gradeAnswer,
} from "@/lib/math/grader";
import { createDemoTopics } from "@/lib/demo-data";
import {
  buildForgeEvaluationFromGrade,
  createExpressionForgeAttemptQuestion,
  EXPRESSION_FORGE_PUZZLES,
  formatByteBinary,
  formatByteHex,
  tilesToLatex,
  validateTileSequence,
  type ExpressionForgePuzzle,
  type ForgeTile,
} from "./expression-forge";

function runServerEvaluation(tiles: ForgeTile[], puzzle: ExpressionForgePuzzle) {
  const latex = tilesToLatex(tiles);
  const grade = gradeAnswer(latex, {
    check_mode: puzzle.checkMode,
    expected_latex: puzzle.targetLatex,
  });
  const live = evaluateExpressionWithComputeEngine(
    latex,
    puzzle.targetLatex,
    puzzle.checkMode
  );
  return buildForgeEvaluationFromGrade(tiles, puzzle, grade, live);
}

describe("Expression Forge ('Countdown') Engine", () => {
  it("verifies every puzzle's sample solution with Compute Engine and valid curriculum topic", () => {
    const topics = createDemoTopics();
    const validSlugs = new Set(topics.map((t) => t.slug));

    for (const puzzle of EXPRESSION_FORGE_PUZZLES) {
      expect(validSlugs.has(puzzle.topicSlug)).toBe(true);
      const res = gradeAnswer(puzzle.sampleSolutionLatex, {
        check_mode: puzzle.checkMode,
        expected_latex: puzzle.targetLatex,
      });
      expect(res.correct, `Puzzle ${puzzle.id} sample solution failed`).toBe(true);

      const attempt = createExpressionForgeAttemptQuestion(puzzle, topics);
      expect(attempt.topicId).toBeTruthy();
      expect(attempt.question.answer_spec.expected_latex).toBe(puzzle.targetLatex);
    }
  });

  it("evaluates tapped tiles live via grader.ts Compute Engine for BIDMAS, algebra, and binary bytes", () => {
    // 1. BIDMAS: (6 + 2) × 3 = 24
    const bidmas = EXPRESSION_FORGE_PUZZLES.find((p) => p.id === "ef-bidmas-24")!;
    const t2 = bidmas.operandTiles.find((t) => t.label === "2")!;
    const t3 = bidmas.operandTiles.find((t) => t.label === "3")!;
    const t6 = bidmas.operandTiles.find((t) => t.label === "6")!;
    const plus = bidmas.operatorTiles.find((t) => t.latex === "+")!;
    const times = bidmas.operatorTiles.find((t) => t.latex === "\\times")!;
    const open = bidmas.operatorTiles.find((t) => t.latex === "(")!;
    const close = bidmas.operatorTiles.find((t) => t.latex === ")")!;

    const hit = runServerEvaluation([open, t6, plus, t2, close, times, t3], bidmas);
    expect(hit.validSyntax).toBe(true);
    expect(hit.isTargetHit).toBe(true);
    expect(hit.numericValue).toBe(24);
    expect(hit.distanceFromTarget).toBe(0);

    // 2. Algebra: 3(2x + 4) ≡ 6x + 12 (implicit multiplication)
    const alg = EXPRESSION_FORGE_PUZZLES.find((p) => p.id === "ef-alg-6x-12")!;
    const a3 = alg.operandTiles.find((t) => t.label === "3")!;
    const a2x = alg.operandTiles.find((t) => t.label === "2x")!;
    const a4 = alg.operandTiles.find((t) => t.label === "4")!;
    const aPlus = alg.operatorTiles.find((t) => t.latex === "+")!;
    const aOpen = alg.operatorTiles.find((t) => t.latex === "(")!;
    const aClose = alg.operatorTiles.find((t) => t.latex === ")")!;

    const algHit = runServerEvaluation([a3, aOpen, a2x, aPlus, a4, aClose], alg);
    expect(algHit.validSyntax).toBe(true);
    expect(algHit.isTargetHit).toBe(true);

    // 3. Binary Byte Forge: 32 + 8 + 4 + 1 = 45 (00101101 / 0x2D)
    const bin = EXPRESSION_FORGE_PUZZLES.find((p) => p.id === "ef-bin-45")!;
    const b32 = bin.operandTiles.find((t) => t.label === "32")!;
    const b8 = bin.operandTiles.find((t) => t.label === "8")!;
    const b4 = bin.operandTiles.find((t) => t.label === "4")!;
    const b1 = bin.operandTiles.find((t) => t.label === "1")!;
    const bPlus = bin.operatorTiles.find((t) => t.latex === "+")!;

    const binHit = runServerEvaluation(
      [b32, bPlus, b8, bPlus, b4, bPlus, b1],
      bin
    );
    expect(binHit.isTargetHit).toBe(true);
    expect(binHit.liveBinary).toBe("00101101");
    expect(binHit.liveHex).toBe("0x2D");
    expect(formatByteBinary(170)).toBe("10101010");
    expect(formatByteHex(170)).toBe("0xAA");
  });

  it("blocks adjacent operand concatenation cheese (e.g. tapping 2 then 3)", () => {
    const bidmas = EXPRESSION_FORGE_PUZZLES[0];
    const t2 = bidmas.operandTiles[0];
    const t3 = bidmas.operandTiles[1];
    const syntax = validateTileSequence([t2, t3]);
    expect(syntax.ok).toBe(false);
    expect(syntax.reason).toContain("operator");
  });
});

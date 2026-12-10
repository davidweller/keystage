import { describe, expect, it } from "vitest";
import { createDemoReviewStates, createDemoTopics } from "@/lib/demo-data";
import {
  buildExaminerPaper,
  evaluateExaminerMark,
  summarizeExaminerPaper,
} from "./be-the-examiner";

describe("Be the Examiner (Mark the Glitch's Paper)", () => {
  const topics = createDemoTopics();
  const reviewStates = createDemoReviewStates(topics);

  it("builds a 5-question paper with 3 KS3 traps and 2 correct answers", () => {
    const paper = buildExaminerPaper({
      topics,
      reviewStates,
      subjectFilter: "mixed",
      yearFilter: "all",
      seed: 7,
    });

    expect(paper.items.length).toBe(5);
    expect(paper.flawedCount).toBe(3);
    expect(paper.correctCount).toBe(2);

    // Every flawed item must have a flaw reason and 3–4 diagnosis options with exactly 1 correct reason
    for (const item of paper.items) {
      if (!item.glitchIsCorrect) {
        expect(item.trueFlawReason).toBeTruthy();
        expect(item.reasonOptions.length).toBeGreaterThanOrEqual(3);
        expect(
          item.reasonOptions.filter((r) => r.isCorrectReason).length
        ).toBe(1);
        expect(item.glitchFinalAnswer).not.toBe(item.correctFinalAnswer);
      } else {
        expect(item.glitchFinalAnswer).toBe(item.correctFinalAnswer);
      }
    }
  });

  it("supports filtering by single subject (Maths, Science, Computing)", () => {
    for (const subj of ["ks3-maths", "ks3-science", "ks3-computing"] as const) {
      const paper = buildExaminerPaper({
        topics,
        subjectFilter: subj,
        seed: 3,
      });
      expect(paper.items.length).toBe(5);
      expect(paper.items.every((i) => i.subjectSlug === subj)).toBe(true);
    }
  });

  it("awards full unassisted FSRS credit only when both spotting and explaining Glitch's flaw", () => {
    const paper = buildExaminerPaper({
      topics,
      subjectFilter: "ks3-maths",
      seed: 12,
    });

    const flawedItem = paper.items.find((i) => !i.glitchIsCorrect)!;
    const rightItem = paper.items.find((i) => i.glitchIsCorrect)!;
    const correctReason = flawedItem.reasonOptions.find((r) => r.isCorrectReason)!;
    const wrongReason = flawedItem.reasonOptions.find((r) => !r.isCorrectReason)!;

    // 1. Spotted AND explained -> 1 mark, fsrsCorrect: true, fsrsHintsUsed: 0 (eligible for Good/Easy)
    const fullCatch = evaluateExaminerMark({
      item: flawedItem,
      verdict: "flawed",
      selectedReasonId: correctReason.id,
    });
    expect(fullCatch.marksAwarded).toBe(1);
    expect(fullCatch.fsrsCorrect).toBe(true);
    expect(fullCatch.fsrsHintsUsed).toBe(0);

    // 2. Spotted with Red Pen, but missed reason -> 0.5 mark, fsrsHintsUsed: 1 (capped at Hard)
    const partialCatch = evaluateExaminerMark({
      item: flawedItem,
      verdict: "flawed",
      selectedReasonId: wrongReason.id,
    });
    expect(partialCatch.marksAwarded).toBe(0.5);
    expect(partialCatch.fsrsCorrect).toBe(true);
    expect(partialCatch.fsrsHintsUsed).toBe(1);

    // 3. Missed trap (gave Green Pen tick to wrong answer) -> 0 marks, fsrsCorrect: false
    const missedTrap = evaluateExaminerMark({
      item: flawedItem,
      verdict: "correct",
    });
    expect(missedTrap.marksAwarded).toBe(0);
    expect(missedTrap.fsrsCorrect).toBe(false);

    // 4. Rightfully ticked Glitch's genuinely correct answer -> 1 mark, full credit
    const confirmedRight = evaluateExaminerMark({
      item: rightItem,
      verdict: "correct",
    });
    expect(confirmedRight.marksAwarded).toBe(1);
    expect(confirmedRight.fsrsCorrect).toBe(true);
    expect(confirmedRight.fsrsHintsUsed).toBe(0);

    // 5. Wrongly crossed out Glitch's correct answer -> 0 marks
    const falseRed = evaluateExaminerMark({
      item: rightItem,
      verdict: "flawed",
    });
    expect(falseRed.marksAwarded).toBe(0);
    expect(falseRed.fsrsCorrect).toBe(false);
  });

  it("summarises an examiner paper accurately with rank and trap count", () => {
    const paper = buildExaminerPaper({ topics, seed: 5 });
    const evals: Record<string, ReturnType<typeof evaluateExaminerMark>> = {};
    for (const item of paper.items) {
      if (item.glitchIsCorrect) {
        evals[item.id] = evaluateExaminerMark({ item, verdict: "correct" });
      } else {
        const rightReason = item.reasonOptions.find((r) => r.isCorrectReason)!;
        evals[item.id] = evaluateExaminerMark({
          item,
          verdict: "flawed",
          selectedReasonId: rightReason.id,
        });
      }
    }

    const summary = summarizeExaminerPaper(paper, evals);
    expect(summary.totalMarks).toBe(5);
    expect(summary.maxMarks).toBe(5);
    expect(summary.percent).toBe(100);
    expect(summary.trapsCaughtAndExplained).toBe(paper.flawedCount);
    expect(summary.rankTitle).toBe("Chief Examiner");
  });
});

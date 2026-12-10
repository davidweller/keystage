import { describe, expect, it } from "vitest";
import { State } from "ts-fsrs";
import { computeCalibrationInsight, evaluateMilestones } from "./milestones";
import type { AttemptRecord, ReviewStateRecord } from "@/lib/types";

function makeAttempt(
  overrides: Partial<AttemptRecord>
): AttemptRecord {
  return {
    id: `att-${Math.random()}`,
    student_id: "demo-student",
    question_id: "q-1",
    skill_id: "sk-1",
    principle_id: null,
    rendered_instance_json: {
      prompt_markdown: "2x + 3 = 11",
      expected_latex: "4",
    },
    activity_type: "free_response",
    answer_given: "4",
    hints_used: 0,
    correct: true,
    confidence: "medium",
    time_taken_ms: 8000,
    created_at: new Date().toISOString(),
    ...overrides,
  };
}

describe("Calibration insights and effort/mastery milestones", () => {
  it("flags sneaky traps when high-confidence answers miss repeatedly", () => {
    const attempts = [
      makeAttempt({ confidence: "high", correct: false }),
      makeAttempt({ confidence: "high", correct: false }),
      makeAttempt({ confidence: "high", correct: true }),
    ];
    const insight = computeCalibrationInsight(attempts);
    expect(insight.headline).toContain("sneaky traps");
    expect(insight.overconfidentMisses).toBe(2);
  });

  it("encourages students who win with low confidence", () => {
    const attempts = [
      makeAttempt({ confidence: "low", correct: true }),
      makeAttempt({ confidence: "low", correct: true }),
      makeAttempt({ confidence: "medium", correct: true }),
    ];
    const insight = computeCalibrationInsight(attempts);
    expect(insight.headline).toContain("Trust your instincts");
    expect(insight.lowConfWins).toBe(2);
  });

  it("unlocks milestones from effort and mastery signals without streak pressure", () => {
    const attempts = [
      makeAttempt({ activity_type: "spot_the_mistake", correct: true, confidence: "high" }),
      makeAttempt({ activity_type: "free_response", correct: true, confidence: "high" }),
      makeAttempt({ activity_type: "free_response", correct: true, confidence: "high" }),
      makeAttempt({ activity_type: "flashcard", correct: true }),
      makeAttempt({ activity_type: "flashcard", correct: true }),
      makeAttempt({ activity_type: "flashcard", correct: true }),
      makeAttempt({ activity_type: "connections_wall", correct: true }),
      makeAttempt({ activity_type: "connections_wall", correct: true }),
      makeAttempt({ activity_type: "connections_wall", correct: true }),
      makeAttempt({ activity_type: "connections_wall", correct: true }),
    ];

    const strongState: ReviewStateRecord = {
      id: "rs-1",
      student_id: "demo-student",
      principle_id: null,
      skill_id: "sk-1",
      status: "active",
      difficulty_tier: 2,
      fsrs_state: State.Review,
      stability: 14,
      difficulty: 4.5,
      reps: 3,
      lapses: 0,
      elapsed_days: 2,
      scheduled_days: 14,
      learning_steps: 0,
      due_date: new Date().toISOString(),
      last_review: new Date().toISOString(),
    };

    const milestones = evaluateMilestones({
      attempts,
      reviewStates: { "sk-1": strongState, "sk-2": strongState, "sk-3": strongState },
      rescuesCompleted: 1,
      testOutsPassed: 1,
      miniQuizzesCompleted: 1,
    });

    expect(milestones.every((m) => m.unlocked)).toBe(true);
  });
});

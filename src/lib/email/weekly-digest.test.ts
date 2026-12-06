import { describe, expect, it } from "vitest";
import { State } from "ts-fsrs";
import { buildWeeklyParentDigest } from "./weekly-digest";
import type { AttemptRecord, ReviewStateRecord } from "@/lib/types";

describe("Weekly Parent Email Digest builder", () => {
  it("aggregates metrics, recurring misconceptions, and flags while keeping scratchpads private", () => {
    const attempts: AttemptRecord[] = [
      {
        id: "a1",
        student_id: "s1",
        question_id: "q1",
        skill_id: "sk1",
        principle_id: null,
        rendered_instance_json: { prompt_markdown: "Test", expected_latex: "5" },
        activity_type: "free_response",
        answer_given: "5",
        hints_used: 0,
        correct: true,
        time_taken_ms: 120_000,
        created_at: new Date().toISOString(),
      },
      {
        id: "a2",
        student_id: "s1",
        question_id: "q2",
        skill_id: "sk2",
        principle_id: null,
        rendered_instance_json: { prompt_markdown: "Test 2", expected_latex: "65" },
        activity_type: "free_response",
        answer_given: "115",
        hints_used: 0,
        correct: false,
        time_taken_ms: 180_000,
        misconception_tag: "confused-alternate-cointerior",
        created_at: new Date().toISOString(),
      },
    ];

    const strongRs: ReviewStateRecord = {
      id: "rs1",
      student_id: "s1",
      principle_id: null,
      skill_id: "sk1",
      status: "active",
      difficulty_tier: 2,
      fsrs_state: State.Review,
      stability: 14,
      difficulty: 4.2,
      reps: 4,
      lapses: 0,
      elapsed_days: 3,
      scheduled_days: 14,
      learning_steps: 0,
      due_date: new Date().toISOString(),
      last_review: new Date().toISOString(),
    };

    const digest = buildWeeklyParentDigest({
      studentName: "Alex",
      weekLabel: "Week of 6 Dec",
      attempts,
      reviewStates: { sk1: strongRs },
      openFlags: [
        {
          id: "f1",
          student_id: "s1",
          skill_id: "sk2",
          stage: 3,
          raised_by: "system",
          status: "open",
          topicTitle: "Angles in Parallel Lines",
        },
      ],
      quarantinedCount: 1,
      rescuesCompleted: 2,
    });

    expect(digest.metrics.activeMinutes).toBe(5);
    expect(digest.metrics.unassistedAccuracyPct).toBe(50);
    expect(digest.metrics.strongSkillsCount).toBe(1);
    expect(digest.metrics.topMisconceptions[0]).toEqual({
      tag: "confused-alternate-cointerior",
      count: 1,
    });
    expect(digest.text).toContain("Angles in Parallel Lines");
    expect(digest.html).toContain("scratchpads and minor slips stay private");
  });
});

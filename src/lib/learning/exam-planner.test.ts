import { describe, expect, it } from "vitest";
import { State } from "ts-fsrs";
import { buildExamCountdownPlan } from "./exam-planner";
import { createInitialReviewState } from "./fsrs";
import type { ReviewStateRecord } from "@/lib/types";

describe("Full Test Mode — FSRS Exam Deadline Compression Planner", () => {
  const NOW = new Date("2026-12-07T09:00:00Z");
  const EXAM = new Date("2026-12-21T09:00:00Z"); // 14 days away

  it("forecasts exam-day recall and ranks priority focus ahead of strong topics", () => {
    const strong: ReviewStateRecord = {
      id: "r1",
      student_id: "s1",
      principle_id: null,
      skill_id: "sk1",
      status: "active",
      difficulty_tier: 2,
      fsrs_state: State.Review,
      stability: 90,
      difficulty: 4.0,
      reps: 6,
      lapses: 0,
      elapsed_days: 5,
      scheduled_days: 90,
      learning_steps: 0,
      due_date: new Date("2027-03-01T09:00:00Z").toISOString(),
      last_review: new Date("2026-12-02T09:00:00Z").toISOString(),
    };

    const fading: ReviewStateRecord = {
      id: "r2",
      student_id: "s1",
      principle_id: null,
      skill_id: "sk2",
      status: "active",
      difficulty_tier: 2,
      fsrs_state: State.Review,
      stability: 5,
      difficulty: 5.5,
      reps: 2,
      lapses: 0,
      elapsed_days: 2,
      scheduled_days: 5,
      learning_steps: 0,
      due_date: new Date("2026-12-10T09:00:00Z").toISOString(),
      last_review: new Date("2026-12-05T09:00:00Z").toISOString(),
    };

    const unpractised = createInitialReviewState({
      id: "r3",
      student_id: "s1",
      skill_id: "sk3",
      now: NOW,
    });

    const plan = buildExamCountdownPlan({
      examTitle: "Year 8 Maths End-of-Term Test",
      examDate: EXAM,
      topics: [
        { topicId: "t-strong", title: "Algebra", reviewState: strong },
        { topicId: "t-fading", title: "Angles", reviewState: fading },
        { topicId: "t-new", title: "Standard Form", reviewState: unpractised },
      ],
      now: NOW,
    });

    expect(plan.daysUntilExam).toBe(14);
    expect(plan.readyCount).toBe(1);
    expect(plan.boosterCount).toBe(1);
    expect(plan.priorityCount).toBe(1);
    // Weakest predicted recall comes first
    expect(plan.forecasts[0].topicId).toBe("t-new");
    expect(plan.forecasts[1].topicId).toBe("t-fading");
    expect(plan.forecasts[1].readiness).toBe("booster_needed");
    expect(plan.forecasts[2].topicId).toBe("t-strong");
    expect(plan.forecasts[2].readiness).toBe("ready");
  });
});

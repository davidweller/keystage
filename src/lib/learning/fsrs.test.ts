import { describe, expect, it } from "vitest";
import { Rating, State } from "ts-fsrs";
import {
  applyImplicitPrerequisiteCredit,
  applyReviewOutcome,
  applyTestOutPass,
  buildSessionQueue,
  createInitialReviewState,
  isActivityAllowedForItem,
} from "./fsrs";
import { evaluateEscalation, resolveEscalationFlag } from "./escalation";
import type { AttemptRecord } from "@/lib/types";

const NOW = new Date("2026-11-29T12:00:00.000Z");
const DAY_MS = 24 * 60 * 60 * 1000;

describe("Modality-Weighted FSRS Learning Engine", () => {
  it("prevents worked/faded examples from inflating long-term FSRS intervals", () => {
    const fresh = createInitialReviewState({
      id: "rs-1",
      student_id: "s1",
      skill_id: "sk-1",
      now: NOW,
    });

    const scaffolded = applyReviewOutcome(fresh, {
      correct: true,
      activityType: "worked_example",
      now: NOW,
    });

    expect(scaffolded.nextState.fsrs_state).toBe(State.Learning);
    expect(scaffolded.nextState.stability).toBeLessThanOrEqual(1);
    expect(scaffolded.appliedGrade).toBeNull();
  });

  it("dampens stability gain on MCQ and hint-assisted answers vs unassisted free response", () => {
    const base = applyTestOutPass(
      createInitialReviewState({
        id: "rs-2",
        student_id: "s1",
        skill_id: "sk-1",
        now: new Date(NOW.getTime() - 12 * DAY_MS),
      }),
      new Date(NOW.getTime() - 12 * DAY_MS),
      12
    );

    const freeResp = applyReviewOutcome(base, {
      correct: true,
      activityType: "free_response",
      hintsUsed: 0,
      timeTakenMs: 12_000,
      now: NOW,
    });

    const hinted = applyReviewOutcome(base, {
      correct: true,
      activityType: "free_response",
      hintsUsed: 1,
      timeTakenMs: 12_000,
      now: NOW,
    });

    const mcq = applyReviewOutcome(base, {
      correct: true,
      activityType: "mcq",
      hintsUsed: 0,
      timeTakenMs: 12_000,
      now: NOW,
    });

    expect(freeResp.nextState.stability).toBeGreaterThan(mcq.nextState.stability);
    expect(freeResp.nextState.stability).toBeGreaterThan(hinted.nextState.stability);
  });

  it("caps connections_wall at Rating.Hard with lighter stability boost and no procedural tier inflation", () => {
    const baseSkill = applyTestOutPass(
      createInitialReviewState({
        id: "rs-wall-sk",
        student_id: "s1",
        skill_id: "sk-1",
        now: new Date(NOW.getTime() - 12 * DAY_MS),
      }),
      new Date(NOW.getTime() - 12 * DAY_MS),
      12
    );

    const freeResp = applyReviewOutcome(baseSkill, {
      correct: true,
      activityType: "free_response",
      hintsUsed: 0,
      timeTakenMs: 5_000,
      now: NOW,
    });

    const wallSkill = applyReviewOutcome(baseSkill, {
      correct: true,
      activityType: "connections_wall",
      hintsUsed: 0,
      timeTakenMs: 5_000,
      now: NOW,
    });

    expect(wallSkill.appliedGrade).toBe(Rating.Hard);
    expect(wallSkill.nextState.stability).toBeGreaterThan(baseSkill.stability);
    expect(wallSkill.nextState.stability).toBeLessThan(freeResp.nextState.stability);
    expect(wallSkill.nextState.difficulty_tier).toBe(baseSkill.difficulty_tier);
    expect(wallSkill.modalityNote.toLowerCase()).toContain("hard");

    // Principle item receives a light principle boost, still capped at Hard
    const basePrinciple = createInitialReviewState({
      id: "rs-wall-pr",
      student_id: "s1",
      principle_id: "pr-1",
      now: NOW,
    });
    const wallPrinciple = applyReviewOutcome(basePrinciple, {
      correct: true,
      activityType: "connections_wall",
      hintsUsed: 0,
      timeTakenMs: 4_000,
      now: NOW,
    });
    expect(wallPrinciple.appliedGrade).toBe(Rating.Hard);
    expect(wallPrinciple.nextState.stability).toBeGreaterThan(0);
    expect(wallPrinciple.modalityNote.toLowerCase()).toContain("principle boost");
  });

  it("awards full Good/Easy FSRS credit for be_the_examiner when both spotting and explaining, and dampens method_triage & step_scramble honestly", () => {
    const baseSkill = {
      ...applyTestOutPass(
        createInitialReviewState({
          id: "rs-games-sk",
          student_id: "s1",
          skill_id: "sk-1",
          now: new Date(NOW.getTime() - 12 * DAY_MS),
        }),
        new Date(NOW.getTime() - 12 * DAY_MS),
        12
      ),
      reps: 3,
    };

    // Be the Examiner: spotted & explained fluently (hintsUsed: 0) -> full Easy credit!
    const examinerFull = applyReviewOutcome(baseSkill, {
      correct: true,
      activityType: "be_the_examiner",
      hintsUsed: 0,
      timeTakenMs: 12_000,
      now: NOW,
    });
    expect(examinerFull.appliedGrade).toBe(Rating.Easy);

    // Be the Examiner: spotted error but missed explanation (hintsUsed: 1) -> capped at Hard
    const examinerPartial = applyReviewOutcome(baseSkill, {
      correct: true,
      activityType: "be_the_examiner",
      hintsUsed: 1,
      timeTakenMs: 12_000,
      now: NOW,
    });
    expect(examinerPartial.appliedGrade).toBe(Rating.Hard);
    expect(examinerFull.nextState.stability).toBeGreaterThan(
      examinerPartial.nextState.stability
    );

    // Method Triage: dampened vs full unassisted retrieval, no difficulty_tier jump
    const triage = applyReviewOutcome(baseSkill, {
      correct: true,
      activityType: "method_triage",
      hintsUsed: 0,
      timeTakenMs: 5_000,
      now: NOW,
    });
    expect(triage.nextState.stability).toBeLessThan(
      examinerFull.nextState.stability
    );
    expect(triage.nextState.difficulty_tier).toBe(baseSkill.difficulty_tier);

    // Step Scramble: clean unassisted sequence -> Rating.Good
    const scramble = applyReviewOutcome(baseSkill, {
      correct: true,
      activityType: "step_scramble",
      hintsUsed: 0,
      timeTakenMs: 14_000,
      now: NOW,
    });
    expect(scramble.appliedGrade).toBe(Rating.Good);
    expect(scramble.nextState.stability).toBeGreaterThan(baseSkill.stability);
  });

  it("decouples self-rated confidence from FSRS penalties and triggers hypercorrection on high-confidence errors", () => {
    const base = createInitialReviewState({
      id: "rs-3",
      student_id: "s1",
      skill_id: "sk-1",
      now: NOW,
    });

    const lowConfCorrect = applyReviewOutcome(base, {
      correct: true,
      activityType: "free_response",
      confidence: "low",
      timeTakenMs: 15_000,
      now: NOW,
    });

    const highConfCorrect = applyReviewOutcome(base, {
      correct: true,
      activityType: "free_response",
      confidence: "high",
      timeTakenMs: 15_000,
      now: NOW,
    });

    // Exact same FSRS rating & stability regardless of low confidence!
    expect(lowConfCorrect.appliedGrade).toBe(highConfCorrect.appliedGrade);
    expect(lowConfCorrect.nextState.stability).toBe(highConfCorrect.nextState.stability);
    expect(lowConfCorrect.calibration).toBe("underconfident");

    const overconfMiss = applyReviewOutcome(base, {
      correct: false,
      activityType: "free_response",
      confidence: "high",
      now: NOW,
    });
    expect(overconfMiss.hypercorrectionTriggered).toBe(true);
    expect(overconfMiss.calibration).toBe("overconfident");
  });

  it("sets moderate initial stability (10–14 days) on Test Out pass", () => {
    const fresh = createInitialReviewState({
      id: "rs-4",
      student_id: "s1",
      skill_id: "sk-1",
      status: "unverified",
      now: NOW,
    });
    const passed = applyTestOutPass(fresh, NOW);
    expect(passed.status).toBe("active");
    expect(passed.stability).toBeGreaterThanOrEqual(10);
    expect(passed.stability).toBeLessThanOrEqual(14);
    expect(passed.difficulty_tier).toBe(2);
  });

  it("grants implicit prerequisite credit and silently verifies unverified Year 7 nodes", () => {
    const y7Unverified = createInitialReviewState({
      id: "rs-y7",
      student_id: "s1",
      skill_id: "sk-y7",
      status: "unverified",
      now: NOW,
    });

    const credit1 = applyImplicitPrerequisiteCredit(y7Unverified, NOW);
    expect(credit1.silentlyVerified).toBe(true);
    expect(credit1.updated.status).toBe("active");
    expect(credit1.updated.stability).toBe(10);

    const credit2 = applyImplicitPrerequisiteCredit(credit1.updated, NOW);
    expect(credit2.silentlyVerified).toBe(false);
    expect(credit2.updated.stability).toBeCloseTo(11.5, 2);
  });

  it("restricts timed Fluency Sprints to Principles and already-Strong skills", () => {
    const learningSkill = createInitialReviewState({
      id: "rs-learn",
      student_id: "s1",
      skill_id: "sk-1",
      now: NOW,
    });
    expect(isActivityAllowedForItem("fluency_sprint", learningSkill, NOW).allowed).toBe(
      false
    );

    const principleItem = createInitialReviewState({
      id: "rs-princ",
      student_id: "s1",
      principle_id: "pr-1",
      now: NOW,
    });
    expect(isActivityAllowedForItem("fluency_sprint", principleItem, NOW).allowed).toBe(
      true
    );

    const strongSkill = applyTestOutPass(learningSkill, NOW, 12);
    expect(isActivityAllowedForItem("fluency_sprint", strongSkill, NOW).allowed).toBe(
      true
    );
  });

  it("caps forced Rescue Missions at 1 per session and interleaves confusable topics", () => {
    const makeReview = (
      id: string,
      skillId: string,
      stability: number,
      daysAgo: number
    ) => ({
      id,
      student_id: "s1",
      principle_id: null,
      skill_id: skillId,
      status: "active" as const,
      difficulty_tier: 2 as const,
      fsrs_state: State.Review as 2,
      stability,
      difficulty: 5,
      reps: 3,
      lapses: 0,
      elapsed_days: daysAgo,
      scheduled_days: Math.round(stability),
      learning_steps: 0,
      due_date: new Date(
        NOW.getTime() - Math.max(1, daysAgo - stability) * DAY_MS
      ).toISOString(),
      last_review: new Date(NOW.getTime() - daysAgo * DAY_MS).toISOString(),
    });

    const result = buildSessionQueue({
      items: [
        // Both below 70% recall on FSRS v5 curve
        { topicId: "t1", reviewState: makeReview("r1", "sk1", 1.5, 25) },
        { topicId: "t2", reviewState: makeReview("r2", "sk2", 1.5, 18) },
        // Due non-rescue reviews: t4 is confusable_with t1 so should be interleaved right after t1!
        { topicId: "t3", reviewState: makeReview("r3", "sk3", 10, 12) },
        { topicId: "t4", reviewState: makeReview("r4", "sk4", 10, 11) },
      ],
      confusableTopicMap: { t1: ["t4"] },
      dailyTimeBudgetMins: 15,
      now: NOW,
    });

    expect(result.forcedRescue).not.toBeNull();
    expect(result.forcedRescue?.topicId).toBe("t1");
    expect(result.optionalRescues.length).toBe(1);
    expect(result.queue.filter((q) => q.isRescueMission).length).toBe(1);
    // Second item should be confusable topic t4 rather than slightly older t3
    expect(result.queue[1].topicId).toBe("t4");
    expect(result.queue[1].interleaveReason).toBe("confusable_interleave");
  });

  it("relaxes review load in Holiday Mode: no forced rescues, no New items, halved budget", () => {
    const overdue = {
      id: "r-over",
      student_id: "s1",
      principle_id: null,
      skill_id: "sk-over",
      status: "active" as const,
      difficulty_tier: 2 as const,
      fsrs_state: State.Review as 2,
      stability: 1.5,
      difficulty: 5,
      reps: 3,
      lapses: 0,
      elapsed_days: 22,
      scheduled_days: 2,
      learning_steps: 0,
      due_date: new Date(NOW.getTime() - 20 * DAY_MS).toISOString(),
      last_review: new Date(NOW.getTime() - 22 * DAY_MS).toISOString(),
    };
    const brandNew = createInitialReviewState({
      id: "r-new",
      student_id: "s1",
      skill_id: "sk-new",
      now: NOW,
    });

    const holidayQueue = buildSessionQueue({
      items: [
        { topicId: "t-over", reviewState: overdue },
        { topicId: "t-new", reviewState: brandNew },
      ],
      dailyTimeBudgetMins: 15,
      holidayMode: true,
      now: NOW,
    });

    expect(holidayQueue.forcedRescue).toBeNull();
    expect(holidayQueue.optionalRescues.length).toBe(1);
    expect(holidayQueue.queue.some((q) => q.topicId === "t-new")).toBe(false);
  });
});

describe("Closed-Loop 3-Stage Escalation Ladder", () => {
  const makeAttempt = (
    id: string,
    correct: boolean,
    excluded = false
  ): AttemptRecord => ({
    id,
    student_id: "s1",
    question_id: "q1",
    skill_id: "sk1",
    principle_id: null,
    rendered_instance_json: { prompt_markdown: "Solve", expected_latex: "4" },
    activity_type: "free_response",
    answer_given: correct ? "4" : "9",
    hints_used: 0,
    correct,
    time_taken_ms: 10_000,
    misconception_tag: correct ? null : "sign-error",
    excluded_from_escalation: excluded,
    created_at: NOW.toISOString(),
  });

  it("ignores reported/quarantined attempts and escalates Stages 1 -> 2 -> 3 cleanly", () => {
    // 3 failures, but 1 is from a quarantined broken question -> should NOT trigger Stage 1!
    const excludedCheck = evaluateEscalation({
      skillAttempts: [
        makeAttempt("a1", false, false),
        makeAttempt("a2", false, false),
        makeAttempt("a3", false, true),
      ],
    });
    expect(excludedCheck.stage).toBe(0);

    // 3 real failures -> Stage 1
    const stage1 = evaluateEscalation({
      skillAttempts: [
        makeAttempt("a1", false),
        makeAttempt("a2", false),
        makeAttempt("a3", false),
      ],
    });
    expect(stage1.stage).toBe(1);
    expect(stage1.action).toBe("serve_fresh_variants");

    // Stage 1 variants still <50% -> Stage 2
    const stage2 = evaluateEscalation({
      skillAttempts: [makeAttempt("a1", false), makeAttempt("a2", false), makeAttempt("a3", false)],
      stage1VariantsCompleted: true,
      stage1VariantAccuracy: 0.25,
      unverifiedY7PrereqTopicIds: ["t-y7-angles"],
    });
    expect(stage2.stage).toBe(2);
    expect(stage2.action).toBe("test_principles_and_y7_prereqs");

    // Principle check fails -> Stage 3 raise flag & pause
    const stage3 = evaluateEscalation({
      skillAttempts: [makeAttempt("a1", false), makeAttempt("a2", false), makeAttempt("a3", false)],
      principleCheckFailed: true,
    });
    expect(stage3.stage).toBe(3);
    expect(stage3.action).toBe("raise_flag_and_pause");
  });

  it("supports both parent resolution and student self-retry re-entering via worked_example", () => {
    const paused = createInitialReviewState({
      id: "rs-p",
      student_id: "s1",
      skill_id: "sk1",
      status: "paused_flagged",
      now: NOW,
    });

    const resolved = resolveEscalationFlag({
      flag: {
        id: "f1",
        student_id: "s1",
        skill_id: "sk1",
        stage: 3,
        raised_by: "system",
        status: "open",
      },
      reviewState: paused,
      resolutionType: "student_self_retry",
      resolvedByUserId: "s1",
      now: NOW,
    });

    expect(resolved.updatedFlag.status).toBe("resolved");
    expect(resolved.updatedFlag.resolution_type).toBe("student_self_retry");
    expect(resolved.updatedReviewState.status).toBe("active");
    expect(resolved.reentryActivity).toBe("worked_example");
  });

  it("caps match_up wind-down mode at Hard without tier inflation, while expression_forge/grid_hunt/balance_scale award full Good credit", () => {
    const base = applyTestOutPass(
      createInitialReviewState({
        id: "rs-tactile",
        student_id: "s1",
        skill_id: "sk-1",
        now: new Date(NOW.getTime() - 12 * DAY_MS),
      }),
      new Date(NOW.getTime() - 12 * DAY_MS),
      12
    );

    const matchUp = applyReviewOutcome(base, {
      correct: true,
      activityType: "match_up",
      hintsUsed: 0,
      timeTakenMs: 8_000,
      now: NOW,
    });
    expect(matchUp.appliedGrade).toBe(Rating.Hard);
    expect(matchUp.nextState.difficulty_tier).toBe(base.difficulty_tier);
    expect(matchUp.modalityNote).toContain("Wind-Down Match-Up");

    for (const act of ["expression_forge", "grid_hunt", "balance_scale"] as const) {
      const res = applyReviewOutcome(base, {
        correct: true,
        activityType: act,
        hintsUsed: 0,
        timeTakenMs: 14_000,
        now: NOW,
      });
      expect(res.appliedGrade).toBe(Rating.Good);
      expect(res.nextState.stability).toBeGreaterThan(matchUp.nextState.stability);
    }
  });
});

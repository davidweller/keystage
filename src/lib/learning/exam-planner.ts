import { State } from "ts-fsrs";
import type { ReviewStateRecord } from "@/lib/types";
import { computeRetrievability } from "./fsrs";

const DAY_MS = 24 * 60 * 60 * 1000;

export interface ExamTopicForecast {
  topicId: string;
  title: string;
  currentRecall: number;
  predictedExamRecall: number;
  readiness: "ready" | "booster_needed" | "priority_focus";
  compressedNextReviewIso: string;
  recommendedAction: string;
}

export interface ExamCountdownPlan {
  examTitle: string;
  examDateIso: string;
  daysUntilExam: number;
  overallPredictedRecallPct: number;
  priorityCount: number;
  boosterCount: number;
  readyCount: number;
  recommendedDailyMins: number;
  forecasts: ExamTopicForecast[];
}

/**
 * Full Test Mode — FSRS Deadline Compression (PRD §6):
 * Projects each topic's FSRS memory curve forward to `examDate` and computes
 * compressed booster dates so predicted recall peaks on test day.
 */
export function buildExamCountdownPlan(params: {
  examTitle: string;
  examDate: Date;
  topics: Array<{ topicId: string; title: string; reviewState: ReviewStateRecord }>;
  targetExamRecall?: number;
  now?: Date;
}): ExamCountdownPlan {
  const now = params.now ?? new Date();
  const target = params.targetExamRecall ?? 0.85;
  const rawDays = Math.ceil((params.examDate.getTime() - now.getTime()) / DAY_MS);
  const daysUntilExam = Math.max(1, rawDays);

  const forecasts: ExamTopicForecast[] = params.topics.map(
    ({ topicId, title, reviewState }) => {
      const isPractised =
        reviewState.fsrs_state !== State.New &&
        reviewState.stability > 0 &&
        Boolean(reviewState.last_review);

      const currentRecall = isPractised
        ? computeRetrievability(reviewState, now)
        : 0.35;
      const predictedExamRecall = isPractised
        ? computeRetrievability(reviewState, params.examDate)
        : 0.25;

      let readiness: ExamTopicForecast["readiness"];
      let compressedDaysFromNow: number;
      let recommendedAction: string;

      if (!isPractised || predictedExamRecall < 0.65) {
        readiness = "priority_focus";
        compressedDaysFromNow = 0;
        recommendedAction = !isPractised
          ? "Unpractised yet — start with a Faded Example today."
          : `Will dip to ${Math.round(predictedExamRecall * 100)}% by test day — practise today.`;
      } else if (predictedExamRecall < target) {
        readiness = "booster_needed";
        compressedDaysFromNow = Math.max(
          0,
          Math.min(daysUntilExam - 1, Math.floor(daysUntilExam * 0.45))
        );
        recommendedAction = `Schedule 1 quick booster in ${compressedDaysFromNow}d to peak above ${Math.round(target * 100)}%.`;
      } else {
        readiness = "ready";
        compressedDaysFromNow = Math.max(0, daysUntilExam - 1);
        recommendedAction = `Strong through exam day (${Math.round(predictedExamRecall * 100)}% predicted recall).`;
      }

      return {
        topicId,
        title,
        currentRecall,
        predictedExamRecall,
        readiness,
        compressedNextReviewIso: new Date(
          now.getTime() + compressedDaysFromNow * DAY_MS
        ).toISOString(),
        recommendedAction,
      };
    }
  );

  // Sort weakest predicted recall first so student tackles highest leverage topics first
  forecasts.sort((a, b) => a.predictedExamRecall - b.predictedExamRecall);

  const avgRecall =
    forecasts.length > 0
      ? forecasts.reduce((sum, f) => sum + f.predictedExamRecall, 0) /
        forecasts.length
      : 0;

  const priorityCount = forecasts.filter(
    (f) => f.readiness === "priority_focus"
  ).length;
  const boosterCount = forecasts.filter(
    (f) => f.readiness === "booster_needed"
  ).length;
  const readyCount = forecasts.filter((f) => f.readiness === "ready").length;

  // Estimate daily minutes needed to bring priority (6 min) and booster (3 min) items up to peak
  const totalWorkMins = priorityCount * 6 + boosterCount * 3;
  const recommendedDailyMins = Math.min(
    30,
    Math.max(5, Math.ceil(totalWorkMins / Math.min(daysUntilExam, 7)))
  );

  return {
    examTitle: params.examTitle,
    examDateIso: params.examDate.toISOString(),
    daysUntilExam,
    overallPredictedRecallPct: Math.round(avgRecall * 100),
    priorityCount,
    boosterCount,
    readyCount,
    recommendedDailyMins,
    forecasts,
  };
}

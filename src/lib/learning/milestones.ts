import { State } from "ts-fsrs";
import type { AttemptRecord, ReviewStateRecord } from "@/lib/types";

export interface CalibrationInsight {
  headline: string;
  detail: string;
  highConfTotal: number;
  highConfAccuracy: number | null;
  lowConfWins: number;
  overconfidentMisses: number;
}

export interface MilestoneStatus {
  slug: string;
  title: string;
  description: string;
  rewardLabel: string;
  unlocked: boolean;
  progressText: string;
}

export function computeCalibrationInsight(
  attempts: AttemptRecord[]
): CalibrationInsight {
  const rated = attempts.filter((a) => Boolean(a.confidence));
  const highConf = rated.filter((a) => a.confidence === "high");
  const highConfCorrect = highConf.filter((a) => a.correct).length;
  const overconfidentMisses = highConf.filter((a) => !a.correct).length;
  const lowConfWins = rated.filter(
    (a) => a.confidence === "low" && a.correct
  ).length;

  if (rated.length < 3) {
    return {
      headline: "Building your calibration profile",
      detail:
        "Rate your confidence on a few questions to unlock personalised instinct insights (never penalises FSRS).",
      highConfTotal: highConf.length,
      highConfAccuracy:
        highConf.length > 0 ? highConfCorrect / highConf.length : null,
      lowConfWins,
      overconfidentMisses,
    };
  }

  const highAcc = highConf.length > 0 ? highConfCorrect / highConf.length : null;

  if (highAcc !== null && highConf.length >= 2 && highAcc < 0.65) {
    return {
      headline: "Watch out for sneaky traps!",
      detail: `${overconfidentMisses} high-confidence miss${overconfidentMisses === 1 ? "" : "es"} spotted. Slow down on the final check—hypercorrection makes these stick!`,
      highConfTotal: highConf.length,
      highConfAccuracy: highAcc,
      lowConfWins,
      overconfidentMisses,
    };
  }

  if (lowConfWins >= 2) {
    return {
      headline: "Trust your instincts more!",
      detail: `You nailed ${lowConfWins} question${lowConfWins === 1 ? "" : "s"} even when you rated confidence Low—you know more than you think!`,
      highConfTotal: highConf.length,
      highConfAccuracy: highAcc,
      lowConfWins,
      overconfidentMisses,
    };
  }

  return {
    headline: "Great instincts!",
    detail:
      highAcc !== null
        ? `When you feel confident, you're right ${Math.round(highAcc * 100)}% of the time.`
        : "Your self-assessment is nicely aligned with your practice accuracy.",
    highConfTotal: highConf.length,
    highConfAccuracy: highAcc,
    lowConfWins,
    overconfidentMisses,
  };
}

export function evaluateMilestones(params: {
  attempts: AttemptRecord[];
  reviewStates: Record<string, ReviewStateRecord>;
  rescuesCompleted: number;
  testOutsPassed: number;
  miniQuizzesCompleted: number;
}): MilestoneStatus[] {
  const {
    attempts,
    reviewStates,
    rescuesCompleted,
    testOutsPassed,
    miniQuizzesCompleted,
  } = params;

  const strongCount = Object.values(reviewStates).filter(
    (rs) => rs.status === "active" && rs.fsrs_state === State.Review && rs.stability >= 10
  ).length;

  const spotMistakeWins = attempts.filter(
    (a) => a.activity_type === "spot_the_mistake" && a.correct
  ).length;

  const flashcardCount = attempts.filter(
    (a) => a.activity_type === "flashcard"
  ).length;

  const wallClearedRows = attempts.filter(
    (a) => a.activity_type === "connections_wall" && a.correct
  ).length;

  const cal = computeCalibrationInsight(attempts);
  const calibratedUnlocked =
    cal.highConfTotal >= 3 &&
    cal.highConfAccuracy !== null &&
    cal.highConfAccuracy >= 0.75;

  return [
    {
      slug: "first-practice",
      title: "Warm-Up Complete",
      description: "Log your first 3 practice attempts in any mode.",
      rewardLabel: "Unlocks Nebula Glow badge",
      unlocked: attempts.length >= 3,
      progressText: `${Math.min(3, attempts.length)} / 3 attempts`,
    },
    {
      slug: "sharp-eye",
      title: "Sharp Eye",
      description: "Correctly catch a flawed step in Spot the Mistake.",
      rewardLabel: "Error Detective title",
      unlocked: spotMistakeWins >= 1,
      progressText: spotMistakeWins >= 1 ? "Unlocked!" : "0 / 1 caught",
    },
    {
      slug: "rescue-hero",
      title: "Rescue Hero",
      description: "Bring a critically overdue Rescue Mission back to Strong.",
      rewardLabel: "Starlight Rescuer badge",
      unlocked: rescuesCompleted >= 1,
      progressText:
        rescuesCompleted >= 1
          ? `${rescuesCompleted} rescued`
          : "0 / 1 rescued",
    },
    {
      slug: "calibrated-mind",
      title: "Great Instincts",
      description: "Hit ≥75% accuracy across at least 3 high-confidence answers.",
      rewardLabel: "Calibration Crown",
      unlocked: calibratedUnlocked,
      progressText:
        cal.highConfTotal < 3
          ? `${cal.highConfTotal} / 3 high-conf answers`
          : `${Math.round((cal.highConfAccuracy ?? 0) * 100)}% accuracy`,
    },
    {
      slug: "test-out-pro",
      title: "Fast-Track Mastery",
      description: "Pass an unassisted Test Out diagnostic on any topic.",
      rewardLabel: "Constellation Pathfinder",
      unlocked: testOutsPassed >= 1,
      progressText:
        testOutsPassed >= 1 ? `${testOutsPassed} passed` : "0 / 1 passed",
    },
    {
      slug: "quiz-challenger",
      title: "Test Ready",
      description: "Finish a mixed-topic Mini-Quiz to practise switching methods.",
      rewardLabel: "Interleaver badge",
      unlocked: miniQuizzesCompleted >= 1,
      progressText:
        miniQuizzesCompleted >= 1
          ? `${miniQuizzesCompleted} completed`
          : "0 / 1 quiz",
    },
    {
      slug: "principle-recaller",
      title: "Formula Vault",
      description: "Practise at least 3 Principle Flashcards.",
      rewardLabel: "Memory Architect badge",
      unlocked: flashcardCount >= 3,
      progressText: `${Math.min(3, flashcardCount)} / 3 cards`,
    },
    {
      slug: "wall-cracker",
      title: "Wall Cracker",
      description: "Clear 4 Connections Wall rows (1 full 4×4 wall) across any subjects.",
      rewardLabel: "Only Connect Pin",
      unlocked: wallClearedRows >= 4,
      progressText: `${Math.min(4, wallClearedRows)} / 4 rows`,
    },
    {
      slug: "star-builder",
      title: "Star Builder",
      description: "Reach 3 or more Strong skills in your constellation.",
      rewardLabel: "Golden Orbit skin",
      unlocked: strongCount >= 3,
      progressText: `${Math.min(3, strongCount)} / 3 Strong skills`,
    },
  ];
}

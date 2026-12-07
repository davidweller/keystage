import type {
  AttemptRecord,
  ReviewStateRecord,
  UnlockState,
} from "@/lib/types";
import type { FlagRecord } from "@/lib/learning/escalation";
import type { DemoQuestionReport } from "@/lib/demo-data";
import type { ConstellationThemeId } from "@/lib/curriculum/themes";
import type { AvatarId } from "@/components/OnboardingModal";

const STORAGE_KEY = "keystage_demo_progress_v1";

export interface PersistedDemoState {
  version: 1;
  unlockOverrides: Record<string, UnlockState>;
  reviewStates: Record<string, ReviewStateRecord>;
  attempts: AttemptRecord[];
  flags: FlagRecord[];
  questionReports: DemoQuestionReport[];
  dailyBudgetMins: 10 | 15 | 20;
  rescuesCompleted: number;
  testOutsPassed: number;
  miniQuizzesCompleted: number;
  onboardingCompleted: boolean;
  avatarId: AvatarId;
  themeId: ConstellationThemeId;
  holidayMode: boolean;
}

export function loadDemoProgress(): PersistedDemoState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedDemoState>;
    if (parsed.version !== 1 || !parsed.reviewStates) return null;
    return {
      version: 1,
      unlockOverrides: parsed.unlockOverrides ?? {},
      reviewStates: parsed.reviewStates,
      attempts: Array.isArray(parsed.attempts) ? parsed.attempts : [],
      flags: Array.isArray(parsed.flags) ? parsed.flags : [],
      questionReports: Array.isArray(parsed.questionReports)
        ? parsed.questionReports
        : [],
      dailyBudgetMins:
        parsed.dailyBudgetMins === 10 ||
        parsed.dailyBudgetMins === 15 ||
        parsed.dailyBudgetMins === 20
          ? parsed.dailyBudgetMins
          : 15,
      rescuesCompleted:
        typeof parsed.rescuesCompleted === "number" ? parsed.rescuesCompleted : 0,
      testOutsPassed:
        typeof parsed.testOutsPassed === "number" ? parsed.testOutsPassed : 0,
      miniQuizzesCompleted:
        typeof parsed.miniQuizzesCompleted === "number"
          ? parsed.miniQuizzesCompleted
          : 0,
      onboardingCompleted: Boolean(parsed.onboardingCompleted),
      avatarId: parsed.avatarId ?? "fox",
      themeId:
        parsed.themeId === "aurora" ||
        parsed.themeId === "nebula" ||
        parsed.themeId === "dawn"
          ? parsed.themeId
          : "aurora",
      holidayMode: Boolean(parsed.holidayMode),
    };
  } catch {
    return null;
  }
}

export function saveDemoProgress(state: PersistedDemoState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private-mode errors gracefully
  }
}

export function clearDemoProgress(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}

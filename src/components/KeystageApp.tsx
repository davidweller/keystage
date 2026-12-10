"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Cpu,
  Download,
  Flame,
  GraduationCap,
  Grid3X3,
  LayoutGrid,
  ListOrdered,
  Mail,
  MoonStar,
  PenLine,
  Play,
  Radar,
  RotateCcw,
  Scale,
  ShieldCheck,
  Sparkles,
  Wrench,
  Zap,
} from "lucide-react";
import type {
  ActivityType,
  AttemptRecord,
  ConfidenceLevel,
  GeneratedQuestion,
  ReviewStateRecord,
  UnlockState,
} from "@/lib/types";
import {
  createDemoReviewStates,
  createDemoTopics,
  INITIAL_DEMO_FLAGS,
  type DemoQuestionReport,
  type DemoTopic,
} from "@/lib/demo-data";
import { ALL_SUBJECT_SYLLABI } from "@/lib/curriculum";
import {
  applyImplicitPrerequisiteCredit,
  applyReviewOutcome,
  applyTestOutPass,
  buildSessionQueue,
  computeRetrievability,
} from "@/lib/learning/fsrs";
import {
  evaluateEscalation,
  resolveEscalationFlag,
  type FlagRecord,
} from "@/lib/learning/escalation";
import {
  clearDemoProgress,
  loadDemoProgress,
  saveDemoProgress,
} from "@/lib/storage/local-store";
import {
  enqueueOfflineMutation,
  flushOfflineQueue,
} from "@/lib/storage/offline-queue";
import { PracticeArena } from "./PracticeArena";
import { SkillTreeView } from "./SkillTreeView";
import { DailyQueueCard } from "./DailyQueueCard";
import { RecapFlashcardsModal } from "./RecapFlashcardsModal";
import { TestOutModal } from "./TestOutModal";
import { MiniQuizView } from "./MiniQuizView";
import { JeopardyBoardView } from "./JeopardyBoardView";
import { ConnectionsWallView } from "./ConnectionsWallView";
import { BeTheExaminerView } from "./BeTheExaminerView";
import { WhichToolView } from "./WhichToolView";
import { StepScrambleView } from "./StepScrambleView";
import { ExpressionForgeView } from "./ExpressionForgeView";
import { MatchUpView } from "./MatchUpView";
import { GridHuntView } from "./GridHuntView";
import { BalanceScaleView } from "./BalanceScaleView";
import { FluencySprintView } from "./FluencySprintView";
import { ExamCountdownView } from "./ExamCountdownView";
import { StudentProfileView } from "./StudentProfileView";
import { ParentHeatmap } from "./ParentHeatmap";
import { ParentContentTools } from "./ParentContentTools";
import { buildWeeklyParentDigest } from "@/lib/email/weekly-digest";
import {
  AVATAR_OPTIONS,
  OnboardingModal,
  type AvatarId,
} from "./OnboardingModal";
import type { ConstellationThemeId } from "@/lib/curriculum/themes";
import type { TopicVisualInfo } from "./ConstellationMap";
import { ThemeToggle } from "./ThemeToggle";

type MainTab = "tree" | "practice" | "games" | "profile" | "parent";
type GameSubTab =
  | "mini_quiz"
  | "be_the_examiner"
  | "method_triage"
  | "step_scramble"
  | "expression_forge"
  | "match_up"
  | "grid_hunt"
  | "balance_scale"
  | "connections_wall"
  | "jeopardy"
  | "fluency_sprint"
  | "exam_countdown";

interface Props {
  supabaseConfigured: boolean;
  aiConfigured?: boolean;
}

export function KeystageApp({
  supabaseConfigured,
  aiConfigured = false,
}: Props) {
  const [activeTab, setActiveTab] = useState<MainTab>("tree");
  const [gameTab, setGameTab] = useState<GameSubTab>("mini_quiz");
  const [activeSubjectSlug, setActiveSubjectSlug] = useState<string>("ks3-maths");
  const [topics, setTopics] = useState<DemoTopic[]>(() => createDemoTopics());
  const [reviewStates, setReviewStates] = useState<
    Record<string, ReviewStateRecord>
  >(() => createDemoReviewStates(createDemoTopics()));
  const [selectedTopicId, setSelectedTopicId] = useState<string>(
    "ks3-maths::y8-maths-angles-parallel-polygons"
  );
  const [practiceStartMode, setPracticeStartMode] = useState<
    "free_response" | "worked_example"
  >("free_response");
  const [attempts, setAttempts] = useState<AttemptRecord[]>([]);
  const [flags, setFlags] = useState<FlagRecord[]>(INITIAL_DEMO_FLAGS);
  const [questionReports, setQuestionReports] = useState<DemoQuestionReport[]>(
    []
  );
  const [recapTopic, setRecapTopic] = useState<DemoTopic | null>(null);
  const [testOutTopic, setTestOutTopic] = useState<DemoTopic | null>(null);
  const [rescueCompleted, setRescueCompleted] = useState(false);
  const [rescuesCompletedCount, setRescuesCompletedCount] = useState(0);
  const [testOutsPassed, setTestOutsPassed] = useState(0);
  const [miniQuizzesCompleted, setMiniQuizzesCompleted] = useState(0);
  const [dailyBudgetMins, setDailyBudgetMins] = useState<10 | 15 | 20>(15);
  const [avatarId, setAvatarId] = useState<AvatarId>("fox");
  const [themeId, setThemeId] = useState<ConstellationThemeId>("aurora");
  const [holidayMode, setHolidayMode] = useState(false);
  const [onboardingCompleted, setOnboardingCompleted] = useState(true);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [showDigestPreview, setShowDigestPreview] = useState(false);
  const [practiceSubjectFilter, setPracticeSubjectFilter] = useState<
    "all" | "ks3-maths" | "ks3-science" | "ks3-computing"
  >("all");
  const [practiceYearFilter, setPracticeYearFilter] = useState<
    "all" | 7 | 8 | 9
  >("all");
  const [monthlyAiCapGbp, setMonthlyAiCapGbp] = useState<5 | 10 | 15 | 25>(10);
  const [byokKeyInput, setByokKeyInput] = useState("");
  const [byokSaveStatus, setByokSaveStatus] = useState<string | null>(null);
  const [byokSaving, setByokSaving] = useState(false);
  const [hydratedFromStorage, setHydratedFromStorage] = useState(false);

  async function handleSaveParentAiSettings(e: React.FormEvent) {
    e.preventDefault();
    if (byokSaving) return;
    setByokSaving(true);
    setByokSaveStatus(null);
    try {
      const res = await fetch("/api/parent/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_ai_settings",
          api_key: byokKeyInput.trim() || null,
          monthly_cap_gbp: monthlyAiCapGbp,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setByokSaveStatus(data.error ?? "Failed to save AI settings");
      } else {
        setByokKeyInput("");
        setByokSaveStatus(
          data.persisted
            ? `Saved securely to Supabase Vault${data.keyLastFour ? ` (•••${data.keyLastFour})` : ""} with £${monthlyAiCapGbp}/mo cap.`
            : data.message ?? `Cap set to £${monthlyAiCapGbp}/mo.`
        );
      }
    } finally {
      setByokSaving(false);
    }
  }

  // Hydrate demo progress from localStorage after mount (SSR-safe)
  useEffect(() => {
    const saved = loadDemoProgress();
    if (saved) {
      setTopics((prev) =>
        prev.map((t) =>
          saved.unlockOverrides[t.id]
            ? { ...t, unlock_state: saved.unlockOverrides[t.id] }
            : t
        )
      );
      setReviewStates((prev) => ({ ...prev, ...saved.reviewStates }));
      setAttempts(saved.attempts);
      setFlags(saved.flags);
      setQuestionReports(saved.questionReports);
      setDailyBudgetMins(saved.dailyBudgetMins);
      setRescuesCompletedCount(saved.rescuesCompleted);
      setTestOutsPassed(saved.testOutsPassed);
      setMiniQuizzesCompleted(saved.miniQuizzesCompleted);
      setAvatarId(saved.avatarId);
      setThemeId(saved.themeId);
      setHolidayMode(saved.holidayMode);
      setOnboardingCompleted(saved.onboardingCompleted);
      if (!saved.onboardingCompleted) {
        setShowOnboarding(true);
      }
    } else {
      setOnboardingCompleted(false);
      setShowOnboarding(true);
    }
    setHydratedFromStorage(true);

    // When Supabase is configured & user is signed in, hydrate live Postgres state over local cache
    if (supabaseConfigured) {
      fetch("/api/state")
        .then((r) => r.json())
        .then((data) => {
          if (!data?.authenticated) return;
          if (data.settings) {
            const b = data.settings.daily_time_budget_mins;
            if (b === 10 || b === 15 || b === 20) setDailyBudgetMins(b);
            if (
              data.settings.active_theme === "aurora" ||
              data.settings.active_theme === "nebula" ||
              data.settings.active_theme === "dawn"
            ) {
              setThemeId(data.settings.active_theme);
            }
          }
          if (Array.isArray(data.topicStates) && data.topicStates.length > 0) {
            const overrides = new Map<string, UnlockState>();
            for (const row of data.topicStates) {
              const tSlug = row.topics?.slug;
              const sSlug = row.topics?.subjects?.slug;
              if (tSlug && sSlug && row.unlock_state) {
                overrides.set(`${sSlug}::${tSlug}`, row.unlock_state as UnlockState);
              }
            }
            if (overrides.size > 0) {
              setTopics((prev) =>
                prev.map((t) =>
                  overrides.has(t.id)
                    ? { ...t, unlock_state: overrides.get(t.id)! }
                    : t
                )
              );
            }
          }
          if (Array.isArray(data.reviewStates) && data.reviewStates.length > 0) {
            const mapped: Record<string, ReviewStateRecord> = {};
            for (const rs of data.reviewStates) {
              const skSlug = rs.skills?.slug;
              const tSlug = rs.skills?.topics?.slug;
              const sSlug = rs.skills?.topics?.subjects?.slug;
              if (skSlug && tSlug && sSlug) {
                const localKey = `sk::${sSlug}::${tSlug}::${skSlug}`;
                mapped[localKey] = {
                  id: rs.id,
                  student_id: rs.student_id,
                  principle_id: rs.principle_id,
                  skill_id: localKey,
                  status: rs.status,
                  difficulty_tier: rs.difficulty_tier,
                  fsrs_state: rs.fsrs_state,
                  stability: rs.stability,
                  difficulty: rs.difficulty,
                  reps: rs.reps,
                  lapses: rs.lapses,
                  elapsed_days: rs.elapsed_days,
                  scheduled_days: rs.scheduled_days,
                  learning_steps: rs.learning_steps,
                  due_date: rs.due_date,
                  last_review: rs.last_review,
                };
              }
            }
            if (Object.keys(mapped).length > 0) {
              setReviewStates((prev) => ({ ...prev, ...mapped }));
            }
          }
        })
        .catch(() => {
          // Stay smoothly on local cache if offline
        });
    }
  }, [supabaseConfigured]);

  // Persist demo progress whenever core state changes
  useEffect(() => {
    if (!hydratedFromStorage) return;
    const unlockOverrides: Record<string, UnlockState> = {};
    for (const t of topics) {
      unlockOverrides[t.id] = t.unlock_state;
    }
    saveDemoProgress({
      version: 1,
      unlockOverrides,
      reviewStates,
      attempts,
      flags,
      questionReports,
      dailyBudgetMins,
      rescuesCompleted: rescuesCompletedCount,
      testOutsPassed,
      miniQuizzesCompleted,
      onboardingCompleted,
      avatarId,
      themeId,
      holidayMode,
    });
  }, [
    hydratedFromStorage,
    topics,
    reviewStates,
    attempts,
    flags,
    questionReports,
    dailyBudgetMins,
    rescuesCompletedCount,
    testOutsPassed,
    miniQuizzesCompleted,
    onboardingCompleted,
    avatarId,
    themeId,
    holidayMode,
  ]);

  // Register lightweight PWA service worker & iOS Safari–safe foreground/online sync flush
  useEffect(() => {
    if (typeof window === "undefined") return;
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    if (!supabaseConfigured) return;

    const tryFlush = () => {
      if (navigator.onLine) {
        flushOfflineQueue().catch(() => {});
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") tryFlush();
    };
    tryFlush();
    window.addEventListener("online", tryFlush);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("online", tryFlush);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [supabaseConfigured]);

  function persistStateMutation(payload: Record<string, unknown>) {
    if (!supabaseConfigured) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      enqueueOfflineMutation(payload);
      return;
    }
    fetch("/api/state", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    })
      .then((r) => {
        if (!r.ok && r.status >= 500) {
          enqueueOfflineMutation(payload);
        }
      })
      .catch(() => {
        enqueueOfflineMutation(payload);
      });
  }

  const selectedTopic =
    topics.find((t) => t.id === selectedTopicId) ??
    topics.find((t) => Boolean(t.template_id)) ??
    topics[0];

  const queueResult = useMemo(() => {
    const confusableMap: Record<string, string[]> = {};
    for (const t of topics) {
      confusableMap[t.id] = t.confusable_topic_ids;
    }
    return buildSessionQueue({
      items: topics
        .filter((t) => t.subject_slug === activeSubjectSlug)
        .map((t) => ({
          topicId: t.id,
          reviewState: reviewStates[t.skill_id],
        })),
      confusableTopicMap: confusableMap,
      dailyTimeBudgetMins: dailyBudgetMins,
      rescueAlreadyCompletedInSession: rescueCompleted,
      holidayMode,
    });
  }, [topics, reviewStates, rescueCompleted, activeSubjectSlug, dailyBudgetMins, holidayMode]);

  function getTopicVisualState(topic: DemoTopic): TopicVisualInfo {
    const rs = reviewStates[topic.skill_id];
    if (topic.unlock_state === "locked") {
      return {
        label: "Fog of War (Locked)",
        badgeClass:
          "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400",
        retrievability: 1,
        kind: "locked",
      };
    }
    if (rs.status === "paused_flagged") {
      return {
        label: "Paused (Flagged)",
        badgeClass:
          "bg-purple-100 text-purple-800 dark:bg-purple-500/20 dark:text-purple-300",
        retrievability: computeRetrievability(rs),
        kind: "flagged",
      };
    }
    if (topic.unlock_state === "unverified" || rs.status === "unverified") {
      return {
        label: "Unverified (Year 7)",
        badgeClass:
          "bg-slate-100 text-slate-600 border border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
        retrievability: 1,
        kind: "unverified",
      };
    }
    const r = computeRetrievability(rs);
    if (rs.fsrs_state === 2 && r < 0.7) {
      return {
        label: `Rescue (${Math.round(r * 100)}%)`,
        badgeClass:
          "bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300",
        retrievability: r,
        kind: "rescue",
      };
    }
    if (rs.fsrs_state === 2 && rs.stability >= 10) {
      return {
        label: `Strong (${Math.round(rs.stability)}d)`,
        badgeClass:
          "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300",
        retrievability: r,
        kind: "strong",
      };
    }
    if (rs.fsrs_state === 2 && r < 0.85) {
      return {
        label: `Fading (${Math.round(r * 100)}%)`,
        badgeClass:
          "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300",
        retrievability: r,
        kind: "fading",
      };
    }
    return {
      label: rs.reps === 0 ? "New" : "Learning",
      badgeClass: "bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-300",
      retrievability: r,
      kind: "learning",
    };
  }

  function handleUnlockInClass(topicId: string) {
    const target = topics.find((t) => t.id === topicId);
    if (!target) return;
    setTopics((prev) =>
      prev.map((t) =>
        t.id === topicId ? { ...t, unlock_state: "unlocked" } : t
      )
    );
    setReviewStates((prev) => ({
      ...prev,
      [target.skill_id]: {
        ...prev[target.skill_id],
        status: "active",
      },
    }));
    persistStateMutation({
      action: "unlock_topic",
      topic_slug: target.slug,
      unlock_state: "unlocked",
      unlocked_via: "in_class",
    });
  }

  function handleTestOutPass(topic: DemoTopic) {
    setTopics((prev) =>
      prev.map((t) =>
        t.id === topic.id ? { ...t, unlock_state: "unlocked" } : t
      )
    );
    setReviewStates((prev) => ({
      ...prev,
      [topic.skill_id]: applyTestOutPass(prev[topic.skill_id]),
    }));
    setTestOutsPassed((c) => c + 1);
  }

  function handleLogFlashcardAttempt(payload: {
    topic: DemoTopic;
    principleSlug: string;
    prompt: string;
    expectedAnswer: string;
    correct: boolean;
    confidence: ConfidenceLevel;
    timeTakenMs: number;
  }) {
    const newAttempt: AttemptRecord = {
      id: `att-fc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      student_id: "demo-student",
      question_id: `principle-${payload.principleSlug}`,
      skill_id: null,
      principle_id: payload.principleSlug,
      rendered_instance_json: {
        prompt_markdown: payload.prompt,
        expected_latex: payload.expectedAnswer,
      },
      activity_type: "flashcard",
      answer_given: payload.correct ? "recalled" : "needs_review",
      hints_used: 0,
      correct: payload.correct,
      confidence: payload.confidence,
      time_taken_ms: payload.timeTakenMs,
      created_at: new Date().toISOString(),
    };
    setAttempts((prev) => [newAttempt, ...prev]);
  }

  function handleResetDemo() {
    clearDemoProgress();
    const freshTopics = createDemoTopics();
    setTopics(freshTopics);
    setReviewStates(createDemoReviewStates(freshTopics));
    setAttempts([]);
    setFlags(INITIAL_DEMO_FLAGS);
    setQuestionReports([]);
    setRescueCompleted(false);
    setRescuesCompletedCount(0);
    setTestOutsPassed(0);
    setMiniQuizzesCompleted(0);
    setDailyBudgetMins(15);
    setAvatarId("fox");
    setThemeId("aurora");
    setHolidayMode(false);
    setOnboardingCompleted(false);
    setShowOnboarding(true);
  }

  function handleAttemptComplete(payload: {
    topicId?: string;
    question: GeneratedQuestion;
    activityType: ActivityType;
    answerGiven: string;
    correct: boolean;
    hintsUsed: number;
    confidence: ConfidenceLevel;
    timeTakenMs: number;
    misconceptionTag: string | null;
  }) {
    const currentTopic =
      (payload.topicId
        ? topics.find((t) => t.id === payload.topicId)
        : null) ?? selectedTopic;
    const currentRs = reviewStates[currentTopic.skill_id];

    const outcome = applyReviewOutcome(currentRs, {
      correct: payload.correct,
      activityType: payload.activityType,
      hintsUsed: payload.hintsUsed,
      timeTakenMs: payload.timeTakenMs,
      confidence: payload.confidence,
    });

    const newAttempt: AttemptRecord = {
      id: `att-${Date.now()}`,
      student_id: "demo-student",
      question_id: payload.question.id ?? "q-demo",
      skill_id: currentTopic.skill_id,
      principle_id: null,
      rendered_instance_json: {
        prompt_markdown: payload.question.prompt_markdown,
        expected_latex: payload.question.answer_spec.expected_latex,
        unit: payload.question.answer_spec.unit,
        template_id: payload.question.template_id,
        template_params: payload.question.template_params_json,
      },
      activity_type: payload.activityType,
      answer_given: payload.answerGiven,
      hints_used: payload.hintsUsed,
      correct: payload.correct,
      confidence: payload.confidence,
      time_taken_ms: payload.timeTakenMs,
      misconception_tag: payload.misconceptionTag,
      excluded_from_escalation:
        payload.activityType === "connections_wall" ||
        payload.activityType === "match_up" ||
        payload.activityType === "method_triage",
      created_at: new Date().toISOString(),
    };

    const nextAttempts = [newAttempt, ...attempts];
    setAttempts(nextAttempts);

    // Check implicit prerequisite credit on unassisted pass (not recognition/scaffolding)
    const prereqCredited: string[] = [];
    const nextReviewStates = {
      ...reviewStates,
      [currentTopic.skill_id]: outcome.nextState,
    };
    let nextTopics = topics;

    if (
      payload.correct &&
      payload.hintsUsed === 0 &&
      payload.activityType !== "worked_example" &&
      payload.activityType !== "faded_example" &&
      payload.activityType !== "connections_wall" &&
      payload.activityType !== "match_up" &&
      payload.activityType !== "method_triage"
    ) {
      if (queueResult.forcedRescue?.topicId === currentTopic.id) {
        setRescueCompleted(true);
        setRescuesCompletedCount((c) => c + 1);
      }

      for (const prereqTopicId of currentTopic.prerequisite_topic_ids) {
        const prereqTopic = topics.find((t) => t.id === prereqTopicId);
        if (!prereqTopic) continue;
        const prereqRs = nextReviewStates[prereqTopic.skill_id];
        const credit = applyImplicitPrerequisiteCredit(prereqRs);
        nextReviewStates[prereqTopic.skill_id] = credit.updated;
        if (credit.silentlyVerified) {
          prereqCredited.push(`${prereqTopic.title} (auto-verified!)`);
          nextTopics = nextTopics.map((t) =>
            t.id === prereqTopicId ? { ...t, unlock_state: "unlocked" } : t
          );
        } else if (credit.updated.stability !== prereqRs.stability) {
          prereqCredited.push(`${prereqTopic.title} (+15% stability)`);
        }
      }
    }

    // Check escalation ladder on skill failures
    if (!payload.correct) {
      const skillHistory = nextAttempts.filter(
        (a) => a.skill_id === currentTopic.skill_id
      );
      const esc = evaluateEscalation({ skillAttempts: skillHistory });
      if (esc.stage === 3) {
        nextReviewStates[currentTopic.skill_id] = {
          ...nextReviewStates[currentTopic.skill_id],
          status: "paused_flagged",
        };
      }
    }

    setTopics(nextTopics);
    setReviewStates(nextReviewStates);

    persistStateMutation({
      action: "log_attempt",
      skill_slug: currentTopic.skill_slug,
      activity_type: payload.activityType,
      answer_given: payload.answerGiven,
      hints_used: payload.hintsUsed,
      correct: payload.correct,
      confidence: payload.confidence,
      time_taken_ms: payload.timeTakenMs,
      misconception_tag: payload.misconceptionTag,
      rendered_instance: newAttempt.rendered_instance_json,
      review_state: nextReviewStates[currentTopic.skill_id],
    });

    return {
      modalityNote: outcome.modalityNote,
      hypercorrectionTriggered: outcome.hypercorrectionTriggered,
      prereqCredited,
    };
  }

  function handleFlagForParent(topic: DemoTopic, note: string) {
    const newFlag: FlagRecord = {
      id: `flag-${Date.now()}`,
      student_id: "demo-student",
      skill_id: topic.skill_id,
      stage: 3,
      raised_by: "student",
      status: "open",
    };
    setFlags((prev) => [newFlag, ...prev]);
    setReviewStates((prev) => ({
      ...prev,
      [topic.skill_id]: {
        ...prev[topic.skill_id],
        status: "paused_flagged",
      },
    }));
    void note;
  }

  function handleResolveFlag(
    flag: FlagRecord,
    resolutionType: "parent" | "student_self_retry"
  ) {
    const rs = reviewStates[flag.skill_id];
    const resolved = resolveEscalationFlag({
      flag,
      reviewState: rs,
      resolutionType,
      resolvedByUserId: resolutionType === "parent" ? "demo-parent" : "demo-student",
    });

    setFlags((prev) =>
      prev.map((f) => (f.id === flag.id ? resolved.updatedFlag : f))
    );
    setReviewStates((prev) => ({
      ...prev,
      [flag.skill_id]: resolved.updatedReviewState,
    }));

    if (resolutionType === "student_self_retry") {
      const targetTopic = topics.find((t) => t.skill_id === flag.skill_id);
      if (targetTopic) {
        setSelectedTopicId(targetTopic.id);
        setPracticeStartMode("worked_example");
        setActiveTab("practice");
      }
    }
  }

  function handleReportQuestionIssue(
    question: GeneratedQuestion,
    reason: string
  ) {
    const report: DemoQuestionReport = {
      id: `qr-${Date.now()}`,
      question_id: question.id ?? "q-demo",
      skill_title: selectedTopic.title,
      reason,
      notes: `Reported during practice (${question.prompt_markdown})`,
      status: "quarantined",
      created_at: new Date().toISOString(),
    };
    setQuestionReports((prev) => [report, ...prev]);
  }

  function exportSyllabusJson() {
    const blob = new Blob(
      [
        JSON.stringify(
          {
            exported_at: new Date().toISOString(),
            school: "TGGS",
            subjects: ALL_SUBJECT_SYLLABI,
          },
          null,
          2
        ),
      ],
      {
        type: "application/json",
      }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "keystage-tggs-ks3-syllabus-backup.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  // Aggregate misconception counts for respectful Parent Dashboard
  const recurringMisconceptions = useMemo(() => {
    const map = new Map<string, number>();
    for (const a of attempts) {
      if (a.misconception_tag) {
        map.set(a.misconception_tag, (map.get(a.misconception_tag) ?? 0) + 1);
      }
    }
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  }, [attempts]);

  const openFlags = flags.filter((f) => f.status === "open");
  const activeAvatar =
    AVATAR_OPTIONS.find((a) => a.id === avatarId) ?? AVATAR_OPTIONS[0];
  const starterTestOutTopic =
    topics.find((t) => t.slug === "y8-maths-indices-standard-form") ??
    topics.find((t) => t.subject_slug === "ks3-maths" && Boolean(t.template_id)) ??
    null;

  return (
    <div className="min-h-screen bg-slate-50 pb-16 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Top Navigation */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowOnboarding(true)}
              title="Customise avatar, sky theme & daily goal"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-sky-500 text-lg text-white shadow-xs transition hover:scale-105"
            >
              <span aria-hidden="true">{activeAvatar.emoji}</span>
              <span className="sr-only">
                <GraduationCap className="h-5 w-5" />
              </span>
            </button>
            <div>
              <h1 className="text-base font-bold leading-tight text-slate-900 dark:text-slate-100">
                Keystage
              </h1>
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                TGGS KS3 Curriculum ({ALL_SUBJECT_SYLLABI.length} Subjects) •{" "}
                {supabaseConfigured ? "Supabase Live" : "Local Demo Mode"}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <nav className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800/90">
              {(
                [
                  { id: "tree", label: "Skill Tree" },
                  { id: "practice", label: "Practice" },
                  { id: "games", label: "Games & Quiz" },
                  { id: "profile", label: "Progress" },
                  {
                    id: "parent",
                    label:
                      openFlags.length > 0
                        ? `Parent (${openFlags.length})`
                        : "Parent",
                  },
                ] as Array<{ id: MainTab; label: string }>
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    activeTab === tab.id
                      ? "bg-white text-indigo-700 shadow-2xs dark:bg-slate-700 dark:text-indigo-300"
                      : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </nav>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pt-6">
        {/* TAB 1: MULTI-YEAR SKILL TREE */}
        {activeTab === "tree" && (
          <div className="space-y-6">
            {/* Rescue Mission Banner (Capped at 1 forced per session) */}
            {queueResult.forcedRescue && (
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-rose-200 bg-gradient-to-r from-rose-50 to-amber-50 p-4 shadow-xs dark:border-rose-500/30 dark:from-rose-950/50 dark:to-amber-950/40">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-600 text-white">
                    <Flame className="h-5 w-5" />
                  </div>
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wide text-rose-700 dark:text-rose-300">
                      Rescue Mission (Capped at 1 per session)
                    </span>
                    <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                      {
                        topics.find(
                          (t) => t.id === queueResult.forcedRescue?.topicId
                        )?.title
                      }
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      Predicted recall dipped to{" "}
                      {Math.round(queueResult.forcedRescue.retrievability * 100)}
                      %. One quick rescue brings it back to Strong!
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedTopicId(queueResult.forcedRescue!.topicId);
                    setPracticeStartMode("free_response");
                    setActiveTab("practice");
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-rose-700"
                >
                  <Play className="h-4 w-4" />
                  Start Rescue
                </button>
              </div>
            )}

            {/* Guided Smart FSRS Daily Queue + Holiday Mode */}
            <DailyQueueCard
              queueResult={queueResult}
              topics={topics}
              dailyBudgetMins={dailyBudgetMins}
              holidayMode={holidayMode}
              onToggleHolidayMode={() => setHolidayMode((h) => !h)}
              onLaunchTopic={(topic) => {
                setSelectedTopicId(topic.id);
                setPracticeStartMode("free_response");
                setActiveTab("practice");
              }}
            />

            {/* Interactive Multi-Subject Skill Tree */}
            <SkillTreeView
              activeSubjectSlug={activeSubjectSlug}
              onSelectSubject={setActiveSubjectSlug}
              topics={topics}
              reviewStates={reviewStates}
              openFlags={openFlags}
              getTopicVisualState={getTopicVisualState}
              onUnlockInClass={handleUnlockInClass}
              onTestOutPass={(topic) => setTestOutTopic(topic)}
              onOpenRecap={(topic) => setRecapTopic(topic)}
              onStartPractice={(topic) => {
                setSelectedTopicId(topic.id);
                setPracticeStartMode("free_response");
                setActiveTab("practice");
              }}
              onResolveFlagSelfRetry={(flag) =>
                handleResolveFlag(flag, "student_self_retry")
              }
              themeId={themeId}
              onChangeTheme={setThemeId}
            />
          </div>
        )}

        {/* TAB 2: PRACTICE ARENA */}
        {activeTab === "practice" && (
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <PracticeArena
                topic={selectedTopic}
                reviewState={reviewStates[selectedTopic.skill_id]}
                initialMode={practiceStartMode}
                onAttemptComplete={handleAttemptComplete}
                onFlagForParent={handleFlagForParent}
                onReportQuestionIssue={handleReportQuestionIssue}
              />
            </div>

            {/* Live FSRS Engine Inspector Sidebar */}
            <aside className="space-y-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Live Practice Topics ({topics.filter((t) => Boolean(t.template_id)).length})
                </h3>
                <div className="mt-2 flex flex-wrap gap-1">
                  {(
                    [
                      { id: "all", label: "All" },
                      { id: "ks3-maths", label: "Maths" },
                      { id: "ks3-science", label: "Science" },
                      { id: "ks3-computing", label: "CS" },
                    ] as const
                  ).map((sub) => (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => setPracticeSubjectFilter(sub.id)}
                      className={`rounded-lg px-2 py-0.5 text-[11px] font-semibold transition ${
                        practiceSubjectFilter === sub.id
                          ? "bg-indigo-600 text-white"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                      }`}
                    >
                      {sub.label}
                    </button>
                  ))}
                  <span className="mx-0.5 text-slate-300 dark:text-slate-700">|</span>
                  {(["all", 7, 8, 9] as const).map((yr) => (
                    <button
                      key={String(yr)}
                      type="button"
                      onClick={() => setPracticeYearFilter(yr)}
                      className={`rounded-lg px-2 py-0.5 text-[11px] font-semibold transition ${
                        practiceYearFilter === yr
                          ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                      }`}
                    >
                      {yr === "all" ? "Y7–9" : `Y${yr}`}
                    </button>
                  ))}
                </div>
                <div className="mt-2.5 max-h-80 space-y-1.5 overflow-y-auto pr-1">
                  {topics
                    .filter((t) => Boolean(t.template_id))
                    .filter(
                      (t) =>
                        practiceSubjectFilter === "all" ||
                        t.subject_slug === practiceSubjectFilter
                    )
                    .filter(
                      (t) =>
                        practiceYearFilter === "all" ||
                        t.year_group === practiceYearFilter
                    )
                    .map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          setSelectedTopicId(t.id);
                          setPracticeStartMode("free_response");
                        }}
                        className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-semibold transition ${
                          t.id === selectedTopic.id
                            ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-200"
                            : "text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800"
                        }`}
                      >
                        <span className="pr-2">{t.title}</span>
                        <span className="shrink-0 text-[11px] text-slate-400 dark:text-slate-500">
                          Y{t.year_group}
                        </span>
                      </button>
                    ))}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Live FSRS State Inspector
                </h3>
                {(() => {
                  const rs = reviewStates[selectedTopic.skill_id];
                  const r = computeRetrievability(rs);
                  return (
                    <dl className="mt-2 grid grid-cols-2 gap-2 text-xs">
                      <div className="rounded-lg bg-slate-50 p-2 dark:bg-slate-800/80">
                        <dt className="text-slate-500 dark:text-slate-400">Status</dt>
                        <dd className="font-mono font-bold text-slate-900 dark:text-slate-100">
                          {rs.status}
                        </dd>
                      </div>
                      <div className="rounded-lg bg-slate-50 p-2 dark:bg-slate-800/80">
                        <dt className="text-slate-500 dark:text-slate-400">Difficulty Tier</dt>
                        <dd className="font-mono font-bold text-slate-900 dark:text-slate-100">
                          {rs.difficulty_tier} / 3
                        </dd>
                      </div>
                      <div className="rounded-lg bg-slate-50 p-2 dark:bg-slate-800/80">
                        <dt className="text-slate-500 dark:text-slate-400">Stability</dt>
                        <dd className="font-mono font-bold text-slate-900 dark:text-slate-100">
                          {rs.stability.toFixed(1)} days
                        </dd>
                      </div>
                      <div className="rounded-lg bg-slate-50 p-2 dark:bg-slate-800/80">
                        <dt className="text-slate-500 dark:text-slate-400">Recall R(t)</dt>
                        <dd className="font-mono font-bold text-slate-900 dark:text-slate-100">
                          {Math.round(r * 100)}%
                        </dd>
                      </div>
                      <div className="rounded-lg bg-slate-50 p-2 dark:bg-slate-800/80">
                        <dt className="text-slate-500 dark:text-slate-400">Reps / Lapses</dt>
                        <dd className="font-mono font-bold text-slate-900 dark:text-slate-100">
                          {rs.reps} / {rs.lapses}
                        </dd>
                      </div>
                      <div className="rounded-lg bg-slate-50 p-2 dark:bg-slate-800/80">
                        <dt className="text-slate-500 dark:text-slate-400">Next Interval</dt>
                        <dd className="font-mono font-bold text-slate-900 dark:text-slate-100">
                          {rs.scheduled_days}d
                        </dd>
                      </div>
                    </dl>
                  );
                })()}
              </div>
            </aside>
          </div>
        )}

        {/* TAB 3: GAMES & MINI-QUIZ HUB */}
        {activeTab === "games" && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: "mini_quiz", label: "Mini-Quiz", Icon: ClipboardCheck },
                    {
                      id: "be_the_examiner",
                      label: "Be the Examiner",
                      Icon: PenLine,
                    },
                    {
                      id: "method_triage",
                      label: "Which Tool?",
                      Icon: Wrench,
                    },
                    {
                      id: "step_scramble",
                      label: "Step Scramble",
                      Icon: ListOrdered,
                    },
                    {
                      id: "expression_forge",
                      label: "Expression Forge",
                      Icon: Flame,
                    },
                    {
                      id: "match_up",
                      label: "Match-Up (Wind-Down)",
                      Icon: MoonStar,
                    },
                    {
                      id: "grid_hunt",
                      label: "Grid Hunt",
                      Icon: Radar,
                    },
                    {
                      id: "balance_scale",
                      label: "Balance the Scale",
                      Icon: Scale,
                    },
                    {
                      id: "connections_wall",
                      label: "Connections Wall (4×4)",
                      Icon: LayoutGrid,
                    },
                    { id: "jeopardy", label: "Jeopardy (5×5)", Icon: Grid3X3 },
                    { id: "fluency_sprint", label: "Fluency Sprint", Icon: Zap },
                    { id: "exam_countdown", label: "Exam Countdown", Icon: CalendarClock },
                  ] as const
                ).map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setGameTab(id)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                      gameTab === id
                        ? "bg-indigo-600 text-white shadow-xs"
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {label}
                  </button>
                ))}
              </div>
              <span className="text-xs text-slate-400 dark:text-slate-500">
                Switch modes freely—every attempt counts honestly.
              </span>
            </div>

            {gameTab === "mini_quiz" && (
              <MiniQuizView
                topics={topics}
                onPracticeTopic={(topic) => {
                  setSelectedTopicId(topic.id);
                  setPracticeStartMode("free_response");
                  setActiveTab("practice");
                }}
                onQuizComplete={() => setMiniQuizzesCompleted((c) => c + 1)}
              />
            )}

            {gameTab === "be_the_examiner" && (
              <BeTheExaminerView
                topics={topics}
                reviewStates={reviewStates}
                onAttemptComplete={handleAttemptComplete}
                onPracticeTopic={(topic) => {
                  setSelectedTopicId(topic.id);
                  setPracticeStartMode("free_response");
                  setActiveTab("practice");
                }}
              />
            )}

            {gameTab === "method_triage" && (
              <WhichToolView
                topics={topics}
                reviewStates={reviewStates}
                onAttemptComplete={handleAttemptComplete}
                onPracticeTopic={(topic) => {
                  setSelectedTopicId(topic.id);
                  setPracticeStartMode("free_response");
                  setActiveTab("practice");
                }}
              />
            )}

            {gameTab === "step_scramble" && (
              <StepScrambleView
                topics={topics}
                reviewStates={reviewStates}
                onAttemptComplete={handleAttemptComplete}
                onPracticeTopic={(topic) => {
                  setSelectedTopicId(topic.id);
                  setPracticeStartMode("free_response");
                  setActiveTab("practice");
                }}
              />
            )}

            {gameTab === "expression_forge" && (
              <ExpressionForgeView
                topics={topics}
                onAttemptComplete={handleAttemptComplete}
                onPracticeTopic={(topic) => {
                  setSelectedTopicId(topic.id);
                  setPracticeStartMode("free_response");
                  setActiveTab("practice");
                }}
              />
            )}

            {gameTab === "match_up" && (
              <MatchUpView
                topics={topics}
                onAttemptComplete={handleAttemptComplete}
              />
            )}

            {gameTab === "grid_hunt" && (
              <GridHuntView
                topics={topics}
                onAttemptComplete={handleAttemptComplete}
                onPracticeTopic={(topic) => {
                  setSelectedTopicId(topic.id);
                  setPracticeStartMode("free_response");
                  setActiveTab("practice");
                }}
              />
            )}

            {gameTab === "balance_scale" && (
              <BalanceScaleView
                topics={topics}
                onAttemptComplete={handleAttemptComplete}
                onPracticeTopic={(topic) => {
                  setSelectedTopicId(topic.id);
                  setPracticeStartMode("free_response");
                  setActiveTab("practice");
                }}
              />
            )}

            {gameTab === "connections_wall" && (
              <ConnectionsWallView
                topics={topics}
                onAttemptComplete={handleAttemptComplete}
                onPrincipleAttempt={handleLogFlashcardAttempt}
                onPracticeTopic={(topic) => {
                  setSelectedTopicId(topic.id);
                  setPracticeStartMode("free_response");
                  setActiveTab("practice");
                }}
              />
            )}

            {gameTab === "jeopardy" && (
              <JeopardyBoardView
                topics={topics}
                onAttemptComplete={handleAttemptComplete}
              />
            )}

            {gameTab === "fluency_sprint" && (
              <FluencySprintView
                topics={topics}
                reviewStates={reviewStates}
                onSkillAttempt={handleAttemptComplete}
                onPrincipleAttempt={handleLogFlashcardAttempt}
              />
            )}

            {gameTab === "exam_countdown" && (
              <ExamCountdownView
                topics={topics}
                reviewStates={reviewStates}
                onPracticeTopic={(topic) => {
                  setSelectedTopicId(topic.id);
                  setPracticeStartMode("free_response");
                  setActiveTab("practice");
                }}
              />
            )}
          </div>
        )}

        {/* TAB 4: STUDENT MASTERY PROFILE & MILESTONES */}
        {activeTab === "profile" && (
          <StudentProfileView
            topics={topics}
            reviewStates={reviewStates}
            attempts={attempts}
            dailyBudgetMins={dailyBudgetMins}
            onChangeDailyBudget={setDailyBudgetMins}
            rescuesCompleted={rescuesCompletedCount}
            testOutsPassed={testOutsPassed}
            miniQuizzesCompleted={miniQuizzesCompleted}
          />
        )}

        {/* TAB 5: PARENT DASHBOARD (RESPECTFUL OVERSIGHT) */}
        {activeTab === "parent" && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  <ShieldCheck className="h-4 w-4" />
                  <span>Trust-Boundary Oversight (Aggregates & Flags Only)</span>
                </div>
                <h2 className="mt-1 text-lg font-bold text-slate-900 dark:text-slate-100">
                  Parent Dashboard
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Day-to-day scratchpads and unflagged practice slips stay private to keep revision low-pressure.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowDigestPreview((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300 dark:hover:bg-indigo-500/25"
                >
                  <Mail className="h-4 w-4" />
                  {showDigestPreview ? "Hide Digest Preview" : "Weekly Email Preview"}
                </button>
                <button
                  type="button"
                  onClick={exportSyllabusJson}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  <Download className="h-4 w-4" />
                  Export Syllabus JSON
                </button>
                {!supabaseConfigured ? (
                  <button
                    type="button"
                    onClick={handleResetDemo}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300 dark:hover:bg-rose-500/25"
                  >
                    <RotateCcw className="h-4 w-4" />
                    Reset Demo Data
                  </button>
                ) : (
                  <Link
                    href="/login"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    Account / Sign In
                  </Link>
                )}
              </div>
            </div>

            {/* Respectful Weekly Parent Email Digest Preview */}
            {showDigestPreview && (() => {
              const digest = buildWeeklyParentDigest({
                studentName: "Year 8 Student",
                weekLabel: "This Week",
                attempts,
                reviewStates,
                openFlags: openFlags.map((f) => ({
                  ...f,
                  topicTitle: topics.find((t) => t.skill_id === f.skill_id)?.title,
                })),
                quarantinedCount: questionReports.length,
                rescuesCompleted: rescuesCompletedCount,
              });
              return (
                <section className="space-y-2 rounded-2xl border border-indigo-200 bg-indigo-50/40 p-5 shadow-xs dark:border-indigo-500/30 dark:bg-indigo-950/30">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-indigo-950 dark:text-indigo-200">
                      {digest.subject}
                    </h3>
                    <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-semibold text-indigo-700 ring-1 ring-indigo-200 dark:bg-slate-900 dark:text-indigo-300 dark:ring-indigo-500/40">
                      Cron: /api/cron/weekly-digest
                    </span>
                  </div>
                  <pre className="overflow-x-auto whitespace-pre-wrap rounded-xl bg-white p-4 font-mono text-xs leading-relaxed text-slate-700 ring-1 ring-slate-200 dark:bg-slate-950 dark:text-slate-300 dark:ring-slate-800">
                    {digest.text}
                  </pre>
                </section>
              );
            })()}

            {/* Summary KPIs */}
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Session Attempts Logged
                </p>
                <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100">
                  {attempts.length}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Open Learning Flags
                </p>
                <p className="mt-1 text-2xl font-bold text-indigo-700 dark:text-indigo-400">
                  {openFlags.length}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Quarantined Questions
                </p>
                <p className="mt-1 text-2xl font-bold text-amber-600 dark:text-amber-400">
                  {questionReports.length}
                </p>
              </div>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              {/* Learning Flag Queue */}
              <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Learning Flag Queue
                </h3>
                {openFlags.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    No open conceptual flags right now.
                  </p>
                ) : (
                  openFlags.map((flag) => {
                    const topic = topics.find((t) => t.skill_id === flag.skill_id);
                    return (
                      <div
                        key={flag.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-purple-200 bg-purple-50/50 p-3 dark:border-purple-500/30 dark:bg-purple-950/30"
                      >
                        <div>
                          <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                            {topic?.title ?? flag.skill_id}
                          </p>
                          <p className="text-xs text-slate-600 dark:text-slate-400">
                            Raised by {flag.raised_by} • Auto-paused in queue
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleResolveFlag(flag, "parent")}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Resolve
                        </button>
                      </div>
                    );
                  })
                )}
              </section>

              {/* Separate Question Quality Queue + Recurring Misconceptions */}
              <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Recurring Misconception Patterns
                  </h3>
                  {recurringMisconceptions.length === 0 ? (
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Deterministic misconception tags will aggregate here as she practises.
                    </p>
                  ) : (
                    <ul className="mt-2 space-y-1.5">
                      {recurringMisconceptions.map(([tag, count]) => (
                        <li
                          key={tag}
                          className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-1.5 text-xs dark:bg-slate-800"
                        >
                          <span className="font-mono text-rose-700 dark:text-rose-400">{tag}</span>
                          <span className="font-semibold text-slate-700 dark:text-slate-200">
                            {count}×
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Question Quality Queue (Separate)
                  </h3>
                  {questionReports.length === 0 ? (
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      No reported or quarantined questions.
                    </p>
                  ) : (
                    <ul className="mt-2 space-y-2">
                      {questionReports.map((qr) => (
                        <li
                          key={qr.id}
                          className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-950 dark:border-amber-500/30 dark:bg-amber-950/40 dark:text-amber-200"
                        >
                          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                          <div>
                            <p className="font-semibold">{qr.skill_title}</p>
                            <p>{qr.notes}</p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </section>
            </div>

            {/* KS3 Maths Term-Plan Mastery Heatmap */}
            <ParentHeatmap
              topics={topics}
              getTopicVisualState={getTopicVisualState}
            />

            {/* Curriculum Diff-Safe Importer & Auto-Verified Question Bank Browser */}
            <ParentContentTools topics={topics} />

            {/* AI Access & Model Routing Status (BYOK via Supabase Vault) */}
            <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
                    <Cpu className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      Claude AI Pipeline, BYOK Vault &amp; Verification Gate
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      Haiku handles novel slip labelling &amp; Pass-2 linking; Sonnet generates questions auto-checked by Compute Engine before publishing.
                    </p>
                  </div>
                </div>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${
                    aiConfigured
                      ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300"
                      : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {aiConfigured
                    ? "Anthropic BYOK Active"
                    : "Deterministic Fallback Active (No API Key Needed)"}
                </span>
              </div>

              <form
                onSubmit={handleSaveParentAiSettings}
                className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-3 text-xs dark:border-slate-800"
              >
                <div className="flex items-center gap-1.5 rounded-xl bg-slate-50 px-2.5 py-1.5 ring-1 ring-slate-200 dark:bg-slate-800/80 dark:ring-slate-700">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">Monthly Cap:</span>
                  {([5, 10, 15, 25] as const).map((cap) => (
                    <button
                      key={cap}
                      type="button"
                      onClick={() => setMonthlyAiCapGbp(cap)}
                      className={`rounded-lg px-2 py-0.5 font-mono font-bold transition ${
                        monthlyAiCapGbp === cap
                          ? "bg-indigo-600 text-white"
                          : "bg-white text-slate-600 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-700"
                      }`}
                    >
                      £{cap}
                    </button>
                  ))}
                </div>
                <input
                  type="password"
                  value={byokKeyInput}
                  onChange={(e) => setByokKeyInput(e.target.value)}
                  placeholder="Optional BYOK key (sk-ant-...)"
                  autoComplete="off"
                  className="min-w-[220px] flex-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 font-mono text-xs text-slate-900 outline-none placeholder:text-slate-400 focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-indigo-400"
                />
                <button
                  type="submit"
                  disabled={byokSaving}
                  className="rounded-xl bg-slate-900 px-3.5 py-1.5 font-semibold text-white hover:bg-slate-800 disabled:opacity-40 dark:bg-indigo-600 dark:hover:bg-indigo-500"
                >
                  {byokSaving ? "Saving..." : "Save to Vault"}
                </button>
              </form>
              {byokSaveStatus && (
                <p className="text-xs font-medium text-indigo-700 dark:text-indigo-300">
                  {byokSaveStatus}
                </p>
              )}
            </section>
          </div>
        )}
      </main>

      {/* First-Run / Customisation Onboarding Modal */}
      {showOnboarding && (
        <OnboardingModal
          initialAvatarId={avatarId}
          initialThemeId={themeId}
          initialBudgetMins={dailyBudgetMins}
          starterTestOutTopic={starterTestOutTopic}
          onComplete={({ avatarId: nextAv, themeId: nextTheme, dailyBudgetMins: nextBudget, launchTestOut }) => {
            setAvatarId(nextAv);
            setThemeId(nextTheme);
            setDailyBudgetMins(nextBudget);
            setOnboardingCompleted(true);
            setShowOnboarding(false);
            if (launchTestOut && starterTestOutTopic) {
              setTestOutTopic(starterTestOutTopic);
            }
          }}
        />
      )}

      {/* Quick Recap ("Cheat Sheet") & Interactive Principle Flashcards Modal */}
      {recapTopic && (
        <RecapFlashcardsModal
          topic={recapTopic}
          onClose={() => setRecapTopic(null)}
          onStartPractice={(topic) => {
            setSelectedTopicId(topic.id);
            setPracticeStartMode("free_response");
            setActiveTab("practice");
          }}
          onLogFlashcardAttempt={handleLogFlashcardAttempt}
        />
      )}

      {/* Real Unassisted Test Out Diagnostic Modal */}
      {testOutTopic && (
        <TestOutModal
          topic={testOutTopic}
          onClose={() => setTestOutTopic(null)}
          onPass={handleTestOutPass}
          onPracticeFaded={(topic) => {
            setSelectedTopicId(topic.id);
            setPracticeStartMode("worked_example");
            setActiveTab("practice");
          }}
        />
      )}
    </div>
  );
}

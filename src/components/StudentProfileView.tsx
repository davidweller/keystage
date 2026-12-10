"use client";

import { useMemo } from "react";
import { State } from "ts-fsrs";
import {
  Award,
  CheckCircle2,
  Clock,
  Compass,
  Flame,
  Sparkles,
  Target,
} from "lucide-react";
import type { AttemptRecord, ReviewStateRecord } from "@/lib/types";
import type { DemoTopic } from "@/lib/demo-data";
import {
  computeCalibrationInsight,
  evaluateMilestones,
} from "@/lib/learning/milestones";

interface Props {
  topics: DemoTopic[];
  reviewStates: Record<string, ReviewStateRecord>;
  attempts: AttemptRecord[];
  dailyBudgetMins: 10 | 15 | 20;
  onChangeDailyBudget: (mins: 10 | 15 | 20) => void;
  rescuesCompleted: number;
  testOutsPassed: number;
  miniQuizzesCompleted: number;
}

export function StudentProfileView({
  topics,
  reviewStates,
  attempts,
  dailyBudgetMins,
  onChangeDailyBudget,
  rescuesCompleted,
  testOutsPassed,
  miniQuizzesCompleted,
}: Props) {
  const mathsTopics = useMemo(
    () => topics.filter((t) => t.subject_slug === "ks3-maths"),
    [topics]
  );

  const stats = useMemo(() => {
    const strongMaths = mathsTopics.filter((t) => {
      const rs = reviewStates[t.skill_id];
      return (
        rs &&
        rs.status === "active" &&
        rs.fsrs_state === State.Review &&
        rs.stability >= 10
      );
    }).length;

    const totalMs = attempts.reduce((sum, a) => sum + (a.time_taken_ms || 0), 0);
    const totalMins = Math.max(0, Math.round(totalMs / 60_000));
    const unassisted = attempts.filter(
      (a) =>
        a.hints_used === 0 &&
        a.activity_type !== "worked_example" &&
        a.activity_type !== "faded_example"
    );
    const accuracy =
      unassisted.length > 0
        ? Math.round(
            (unassisted.filter((a) => a.correct).length / unassisted.length) *
              100
          )
        : null;

    return { strongMaths, totalMins, accuracy };
  }, [mathsTopics, reviewStates, attempts]);

  const calibration = useMemo(
    () => computeCalibrationInsight(attempts),
    [attempts]
  );

  const milestones = useMemo(
    () =>
      evaluateMilestones({
        attempts,
        reviewStates,
        rescuesCompleted,
        testOutsPassed,
        miniQuizzesCompleted,
      }),
    [attempts, reviewStates, rescuesCompleted, testOutsPassed, miniQuizzesCompleted]
  );

  const unlockedCount = milestones.filter((m) => m.unlocked).length;

  return (
    <div className="space-y-6">
      {/* Header + Daily Time Goal Picker */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-indigo-600 dark:text-indigo-400">
            <Sparkles className="h-4 w-4" />
            <span>Your Mastery Profile</span>
          </div>
          <h2 className="mt-1 text-lg font-bold text-slate-900 dark:text-slate-100">
            Progress, Instincts &amp; Milestones
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Rewards unlock through effort, rescue missions, and smart calibration—never stressful streak penalties.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800/80">
          <Clock className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
          <span className="font-semibold text-slate-700 dark:text-slate-200">Daily Goal:</span>
          {([10, 15, 20] as const).map((mins) => (
            <button
              key={mins}
              type="button"
              onClick={() => onChangeDailyBudget(mins)}
              className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                dailyBudgetMins === mins
                  ? "bg-indigo-600 text-white shadow-2xs"
                  : "bg-white text-slate-600 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-700"
              }`}
            >
              {mins}m
            </button>
          ))}
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            <Target className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <span>Strong Maths Topics</span>
          </div>
          <p className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-slate-100">
            {stats.strongMaths}{" "}
            <span className="text-sm font-medium text-slate-400 dark:text-slate-500">
              / {mathsTopics.length}
            </span>
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            <Flame className="h-4 w-4 text-rose-500 dark:text-rose-400" />
            <span>Skills Rescued</span>
          </div>
          <p className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-slate-100">
            {rescuesCompleted}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            <Compass className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            <span>Unassisted Accuracy</span>
          </div>
          <p className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-slate-100">
            {stats.accuracy !== null ? `${stats.accuracy}%` : "—"}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            <Clock className="h-4 w-4 text-sky-600 dark:text-sky-400" />
            <span>Active Practice Logged</span>
          </div>
          <p className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-slate-100">
            {attempts.length}{" "}
            <span className="text-sm font-medium text-slate-400 dark:text-slate-500">
              ({stats.totalMins}m)
            </span>
          </p>
        </div>
      </div>

      {/* Playful Calibration Insights */}
      <section className="rounded-2xl border border-indigo-200 bg-gradient-to-r from-indigo-50/80 via-white to-sky-50/80 p-5 shadow-xs dark:border-indigo-500/30 dark:from-indigo-950/40 dark:via-slate-900 dark:to-sky-950/30">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              Confidence Calibration
            </span>
            <h3 className="mt-1 text-base font-bold text-slate-900 dark:text-slate-100">
              {calibration.headline}
            </h3>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{calibration.detail}</p>
          </div>
          <div className="flex gap-3 text-xs">
            <div className="rounded-xl bg-white/90 px-3 py-2 text-center shadow-2xs dark:bg-slate-800/90">
              <p className="font-mono text-base font-bold text-slate-900 dark:text-slate-100">
                {calibration.highConfAccuracy !== null
                  ? `${Math.round(calibration.highConfAccuracy * 100)}%`
                  : "—"}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">High-Conf Acc</p>
            </div>
            <div className="rounded-xl bg-white/90 px-3 py-2 text-center shadow-2xs dark:bg-slate-800/90">
              <p className="font-mono text-base font-bold text-emerald-700 dark:text-emerald-400">
                {calibration.lowConfWins}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Low-Conf Wins</p>
            </div>
          </div>
        </div>
      </section>

      {/* Effort & Mastery Milestones */}
      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Effort &amp; Mastery Milestones
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Unlocked {unlockedCount} of {milestones.length} milestones
            </p>
          </div>
          <Award className="h-5 w-5 text-amber-500 dark:text-amber-400" />
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {milestones.map((m) => (
            <div
              key={m.slug}
              className={`rounded-xl border p-3.5 transition ${
                m.unlocked
                  ? "border-emerald-200 bg-emerald-50/50 dark:border-emerald-500/30 dark:bg-emerald-950/30"
                  : "border-slate-200 bg-slate-50/50 dark:border-slate-800 dark:bg-slate-800/50"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">{m.title}</h4>
                {m.unlocked ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <span className="rounded-full bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                    Locked
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{m.description}</p>
              <div className="mt-2.5 flex items-center justify-between text-[11px]">
                <span className="font-semibold text-indigo-700 dark:text-indigo-300">
                  {m.rewardLabel}
                </span>
                <span className="font-mono text-slate-500 dark:text-slate-400">
                  {m.progressText}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

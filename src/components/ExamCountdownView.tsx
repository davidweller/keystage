"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Award,
  CalendarClock,
  CheckCircle2,
  Clock,
  Flame,
  Play,
  Sparkles,
} from "lucide-react";
import type { ReviewStateRecord } from "@/lib/types";
import type { DemoTopic } from "@/lib/demo-data";
import { buildExamCountdownPlan } from "@/lib/learning/exam-planner";

interface Props {
  topics: DemoTopic[];
  reviewStates: Record<string, ReviewStateRecord>;
  onPracticeTopic: (topic: DemoTopic) => void;
}

function defaultDateInDays(days: number): string {
  const d = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 10);
}

export function ExamCountdownView({
  topics,
  reviewStates,
  onPracticeTopic,
}: Props) {
  const [subject, setSubject] = useState<
    "ks3-maths" | "ks3-science" | "ks3-computing"
  >("ks3-maths");
  const [examTitle, setExamTitle] = useState("Year 8 End-of-Term Assessment");
  const [examDateStr, setExamDateStr] = useState(() => defaultDateInDays(14));
  const [actualScoreInput, setActualScoreInput] = useState("");
  const [calibrationLog, setCalibrationLog] = useState<
    Array<{
      id: string;
      examTitle: string;
      predictedPct: number;
      actualPct: number;
      loggedAt: string;
    }>
  >([]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = window.localStorage.getItem("keystage_exam_calibrations_v1");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setCalibrationLog(parsed);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  function handleLogActualResult(e: React.FormEvent) {
    e.preventDefault();
    const score = Number(actualScoreInput);
    if (!Number.isFinite(score) || score < 0 || score > 100) return;
    const entry = {
      id: `cal-${Date.now()}`,
      examTitle: examTitle.trim() || "School Test",
      predictedPct: plan.overallPredictedRecallPct,
      actualPct: Math.round(score),
      loggedAt: new Date().toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
      }),
    };
    const next = [entry, ...calibrationLog].slice(0, 6);
    setCalibrationLog(next);
    setActualScoreInput("");
    try {
      window.localStorage.setItem(
        "keystage_exam_calibrations_v1",
        JSON.stringify(next)
      );
    } catch {
      // Ignore
    }
  }

  const subjectTopics = useMemo(
    () =>
      topics
        .filter((t) => t.subject_slug === subject && Boolean(t.template_id))
        .sort((a, b) => a.year_group - b.year_group || a.order_index - b.order_index),
    [topics, subject]
  );

  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    topics
      .filter(
        (t) =>
          t.subject_slug === "ks3-maths" &&
          Boolean(t.template_id) &&
          t.year_group === 8
      )
      .slice(0, 5)
      .map((t) => t.id)
  );

  function switchSubject(
    nextSub: "ks3-maths" | "ks3-science" | "ks3-computing"
  ) {
    setSubject(nextSub);
    const defaults = topics
      .filter((t) => t.subject_slug === nextSub && Boolean(t.template_id))
      .slice(0, 5)
      .map((t) => t.id);
    setSelectedIds(defaults);
  }

  function toggleTopic(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id)
        ? prev.filter((x) => x !== id)
        : prev.length >= 8
          ? prev
          : [...prev, id]
    );
  }

  const plan = useMemo(() => {
    const chosen = subjectTopics.filter((t) => selectedIds.includes(t.id));
    const targetDate = new Date(`${examDateStr}T09:00:00`);
    const safeDate = Number.isNaN(targetDate.getTime())
      ? new Date(Date.now() + 14 * 86_400_000)
      : targetDate;

    return buildExamCountdownPlan({
      examTitle,
      examDate: safeDate,
      topics: chosen.map((t) => ({
        topicId: t.id,
        title: t.title,
        reviewState: reviewStates[t.skill_id],
      })),
    });
  }, [examTitle, examDateStr, subjectTopics, selectedIds, reviewStates]);

  const topicById = useMemo(
    () => new Map(topics.map((t) => [t.id, t])),
    [topics]
  );

  return (
    <div className="space-y-5">
      {/* Setup Card */}
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-indigo-600 dark:text-indigo-400">
              <CalendarClock className="h-4 w-4" />
              <span>Full Test Mode • FSRS Deadline Compression</span>
            </div>
            <h2 className="mt-1 text-lg font-bold text-slate-900 dark:text-slate-100">
              Exam Countdown Planner
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Set an upcoming test date to project your FSRS recall curve onto test day and spot which topics need a compressed booster.
            </p>
          </div>

          <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-semibold dark:bg-slate-800">
            <button
              type="button"
              onClick={() => switchSubject("ks3-maths")}
              className={`rounded-lg px-2.5 py-1 transition ${
                subject === "ks3-maths"
                  ? "bg-white text-indigo-700 shadow-2xs dark:bg-slate-700 dark:text-indigo-300"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              Maths
            </button>
            <button
              type="button"
              onClick={() => switchSubject("ks3-science")}
              className={`rounded-lg px-2.5 py-1 transition ${
                subject === "ks3-science"
                  ? "bg-white text-emerald-700 shadow-2xs dark:bg-slate-700 dark:text-emerald-300"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              Science
            </button>
            <button
              type="button"
              onClick={() => switchSubject("ks3-computing")}
              className={`rounded-lg px-2.5 py-1 transition ${
                subject === "ks3-computing"
                  ? "bg-white text-sky-700 shadow-2xs dark:bg-slate-700 dark:text-sky-300"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              CS
            </button>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1 text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-300">Assessment Name</span>
            <input
              type="text"
              value={examTitle}
              onChange={(e) => setExamTitle(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-indigo-400"
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-300">Exam Date</span>
            <input
              type="date"
              value={examDateStr}
              onChange={(e) => setExamDateStr(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-indigo-400"
            />
          </label>
        </div>

        {/* Topic Pills */}
        <div className="space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-600 dark:text-slate-300">
              Select topics on the test ({selectedIds.length} / 8):
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {subjectTopics.map((t) => {
              const active = selectedIds.includes(t.id);
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => toggleTopic(t.id)}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                    active
                      ? "border-indigo-600 bg-indigo-50 text-indigo-800 dark:border-indigo-400 dark:bg-indigo-500/20 dark:text-indigo-200"
                      : "border-slate-200 bg-white text-slate-600 hover:border-indigo-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-indigo-400"
                  }`}
                >
                  Y{t.year_group}: {t.title}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Exam Readiness Forecast */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Countdown</p>
          <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100">
            {plan.daysUntilExam} day{plan.daysUntilExam === 1 ? "" : "s"}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Predicted Recall on Test Day
          </p>
          <p className="mt-1 text-2xl font-bold text-indigo-700 dark:text-indigo-400">
            {plan.overallPredictedRecallPct}%
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <p className="flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400">
            <Clock className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            Compressed Daily Pace
          </p>
          <p className="mt-1 text-2xl font-bold text-emerald-700 dark:text-emerald-400">
            ~{plan.recommendedDailyMins} min/day
          </p>
        </div>
      </div>

      {/* Topic-by-Topic Booster Plan */}
      <div className="space-y-2.5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
          Topic-by-Topic Exam-Day Forecast
        </h3>
        {plan.forecasts.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Pick at least one topic above to generate a compressed booster schedule.
          </p>
        ) : (
          plan.forecasts.map((f) => {
            const topic = topicById.get(f.topicId);
            const pct = Math.round(f.predictedExamRecall * 100);
            return (
              <div
                key={f.topicId}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 text-xs dark:border-slate-700 dark:bg-slate-800/60"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-slate-900 dark:text-slate-100">{f.title}</span>
                    {f.readiness === "ready" ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" />
                        Ready ({pct}%)
                      </span>
                    ) : f.readiness === "booster_needed" ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900 dark:bg-amber-500/20 dark:text-amber-300">
                        <Sparkles className="h-3 w-3" />
                        Booster ({pct}%)
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-800 dark:bg-rose-500/20 dark:text-rose-300">
                        <Flame className="h-3 w-3" />
                        Priority ({pct}%)
                      </span>
                    )}
                  </div>
                  <p className="text-slate-600 dark:text-slate-300">{f.recommendedAction}</p>
                </div>
                {topic && (
                  <button
                    type="button"
                    onClick={() => onPracticeTopic(topic)}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    <Play className="h-3.5 w-3.5" />
                    Boost Now
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Post-Exam Calibration: Compare Actual School Test Score vs FSRS Forecast */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2">
          <Award className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Post-Test Calibration (Actual Score vs FSRS Forecast)
          </h3>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          After you get your school test back, log your actual percentage here to see how closely FSRS predicted your real exam performance.
        </p>
        <form
          onSubmit={handleLogActualResult}
          className="flex flex-wrap items-center gap-2 text-xs"
        >
          <input
            type="number"
            min={0}
            max={100}
            value={actualScoreInput}
            onChange={(e) => setActualScoreInput(e.target.value)}
            placeholder="Actual test % (e.g. 88)"
            className="w-48 rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 outline-none placeholder:text-slate-400 focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-indigo-400"
          />
          <button
            type="submit"
            disabled={!actualScoreInput.trim()}
            className="rounded-xl bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700 disabled:opacity-40"
          >
            Compare Against {plan.overallPredictedRecallPct}% Forecast
          </button>
        </form>

        {calibrationLog.length > 0 && (
          <div className="space-y-1.5 pt-1">
            {calibrationLog.map((entry) => {
              const delta = entry.actualPct - entry.predictedPct;
              return (
                <div
                  key={entry.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs dark:bg-slate-800/80"
                >
                  <div>
                    <span className="font-bold text-slate-900 dark:text-slate-100">
                      {entry.examTitle}
                    </span>
                    <span className="ml-2 text-slate-400 dark:text-slate-500">{entry.loggedAt}</span>
                  </div>
                  <div className="flex items-center gap-2 font-mono">
                    <span className="text-slate-600 dark:text-slate-300">
                      Predicted: <strong>{entry.predictedPct}%</strong>
                    </span>
                    <span className="text-slate-400 dark:text-slate-500">vs</span>
                    <span className="text-indigo-700 dark:text-indigo-400">
                      Actual: <strong>{entry.actualPct}%</strong>
                    </span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                        Math.abs(delta) <= 8
                          ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300"
                          : delta > 0
                            ? "bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-300"
                            : "bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-300"
                      }`}
                    >
                      {delta >= 0 ? `+${delta}%` : `${delta}%`}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

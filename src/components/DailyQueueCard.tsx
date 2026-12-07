"use client";

import { Clock, Compass, Palmtree, Play, Sparkles } from "lucide-react";
import type { SessionQueueResult } from "@/lib/learning/fsrs";
import type { DemoTopic } from "@/lib/demo-data";

interface Props {
  queueResult: SessionQueueResult;
  topics: DemoTopic[];
  dailyBudgetMins: 10 | 15 | 20;
  holidayMode: boolean;
  onToggleHolidayMode: () => void;
  onLaunchTopic: (topic: DemoTopic) => void;
}

const REASON_LABELS: Record<
  SessionQueueResult["queue"][number]["interleaveReason"],
  { label: string; pill: string }
> = {
  rescue: { label: "Rescue", pill: "bg-rose-100 text-rose-800" },
  due_review: { label: "Due Review", pill: "bg-amber-100 text-amber-800" },
  confusable_interleave: {
    label: "Contrast",
    pill: "bg-fuchsia-100 text-fuchsia-800",
  },
  blocked_new: { label: "Learning", pill: "bg-sky-100 text-sky-800" },
};

export function DailyQueueCard({
  queueResult,
  topics,
  dailyBudgetMins,
  holidayMode,
  onToggleHolidayMode,
  onLaunchTopic,
}: Props) {
  const topicById = new Map(topics.map((t) => [t.id, t]));
  const queuedTopics = queueResult.queue
    .map((item) => ({
      item,
      topic: topicById.get(item.topicId),
    }))
    .filter(
      (entry): entry is { item: SessionQueueResult["queue"][number]; topic: DemoTopic } =>
        Boolean(entry.topic && entry.topic.template_id)
    )
    .slice(0, 5);

  const effectiveBudget = holidayMode
    ? Math.max(5, Math.round(dailyBudgetMins * 0.5))
    : dailyBudgetMins;

  const firstTopic = queuedTopics[0]?.topic ?? null;

  return (
    <div
      className={`rounded-2xl border p-4 shadow-xs transition ${
        holidayMode
          ? "border-teal-200 bg-gradient-to-r from-teal-50/80 via-white to-sky-50/70"
          : "border-indigo-200/80 bg-gradient-to-r from-indigo-50/60 via-white to-sky-50/60"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white ${
              holidayMode ? "bg-teal-600" : "bg-indigo-600"
            }`}
          >
            {holidayMode ? (
              <Palmtree className="h-4 w-4" />
            ) : (
              <Compass className="h-4 w-4" />
            )}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-bold text-slate-900">
                {holidayMode
                  ? "Holiday Mode — Gentle Maintenance Queue"
                  : "Today's Smart FSRS Queue"}
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200">
                <Clock className="h-3 w-3 text-indigo-600" />
                ~{Math.min(effectiveBudget, queueResult.totalEstimatedMinutes)} /{" "}
                {effectiveBudget} min budget
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-600">
              {holidayMode
                ? "New topics and forced rescues are paused so you can recharge without returning to an overdue wall."
                : "Ordered by recall urgency, discriminative contrast (confusable topics), and your daily time budget."}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleHolidayMode}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
              holidayMode
                ? "border-teal-300 bg-teal-600 text-white hover:bg-teal-700"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            <Palmtree className="h-3.5 w-3.5" />
            {holidayMode ? "Holiday Mode: ON" : "Holiday Mode"}
          </button>

          {firstTopic && (
            <button
              type="button"
              onClick={() => onLaunchTopic(firstTopic)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700"
            >
              <Play className="h-3.5 w-3.5" />
              Start Next
            </button>
          )}
        </div>
      </div>

      {queuedTopics.length > 0 ? (
        <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-200/70 pt-3">
          {queuedTopics.map(({ item, topic }, idx) => {
            const meta = REASON_LABELS[item.interleaveReason];
            return (
              <button
                key={topic.id}
                type="button"
                onClick={() => onLaunchTopic(topic)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 transition hover:border-indigo-400 hover:bg-indigo-50/40"
              >
                <span className="font-mono text-[10px] text-slate-400">
                  {idx + 1}.
                </span>
                <span className="max-w-[200px] truncate">{topic.title}</span>
                <span
                  className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${meta.pill}`}
                >
                  {meta.label}
                </span>
              </button>
            );
          })}
        </div>
      ) : (
        <p className="mt-3 flex items-center gap-1.5 border-t border-slate-200/70 pt-3 text-xs font-medium text-emerald-700">
          <Sparkles className="h-3.5 w-3.5" />
          All caught up for this subject! Pick any star below to explore freely.
        </p>
      )}
    </div>
  );
}

"use client";

import { useMemo, useState } from "react";
import type { YearGroup } from "@/lib/types";
import type { DemoTopic } from "@/lib/demo-data";
import { ALL_SUBJECT_SYLLABI } from "@/lib/curriculum";
import type { TopicVisualInfo } from "./ConstellationMap";

interface Props {
  topics: DemoTopic[];
  getTopicVisualState: (topic: DemoTopic) => TopicVisualInfo;
}

const CELL_STYLES: Record<TopicVisualInfo["kind"], string> = {
  strong:
    "bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-500/20 dark:text-emerald-200 dark:border-emerald-500/40",
  learning:
    "bg-sky-100 text-sky-900 border-sky-300 dark:bg-sky-500/20 dark:text-sky-200 dark:border-sky-500/40",
  fading:
    "bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-500/20 dark:text-amber-200 dark:border-amber-500/40",
  rescue:
    "bg-rose-100 text-rose-900 border-rose-300 dark:bg-rose-500/20 dark:text-rose-200 dark:border-rose-500/40",
  flagged:
    "bg-purple-100 text-purple-900 border-purple-300 dark:bg-purple-500/20 dark:text-purple-200 dark:border-purple-500/40",
  unverified:
    "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
  locked:
    "bg-slate-50 text-slate-400 border-dashed border-slate-200 dark:bg-slate-900/50 dark:text-slate-500 dark:border-slate-700",
};

export function ParentHeatmap({ topics, getTopicVisualState }: Props) {
  const [subjectSlug, setSubjectSlug] = useState<string>("ks3-maths");

  const activeSyllabus =
    ALL_SUBJECT_SYLLABI.find((s) => s.subject.slug === subjectSlug) ??
    ALL_SUBJECT_SYLLABI[0];

  const subjectByYear = useMemo(() => {
    const subTopics = topics
      .filter((t) => t.subject_slug === activeSyllabus.subject.slug)
      .sort((a, b) => a.order_index - b.order_index);

    return ([7, 8, 9] as YearGroup[]).map((year) => ({
      year,
      items: subTopics.filter((t) => t.year_group === year),
    }));
  }, [topics, activeSyllabus.subject.slug]);

  return (
    <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            KS3 Term-Plan Mastery Heatmap — {activeSyllabus.subject.name}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            High-level mastery snapshot aligned to TGGS Years 7–9 across all {ALL_SUBJECT_SYLLABI.length} subjects — no private scratchpads surfaced.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[10px] font-semibold">
          <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-200">Strong</span>
          <span className="rounded bg-sky-100 px-1.5 py-0.5 text-sky-900 dark:bg-sky-500/20 dark:text-sky-200">Learning</span>
          <span className="rounded bg-amber-100 px-1.5 py-0.5 text-amber-900 dark:bg-amber-500/20 dark:text-amber-200">Fading</span>
          <span className="rounded bg-rose-100 px-1.5 py-0.5 text-rose-900 dark:bg-rose-500/20 dark:text-rose-200">Rescue</span>
          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-600 dark:bg-slate-800 dark:text-slate-300">Y7 Unverified</span>
          <span className="rounded border border-dashed border-slate-300 px-1.5 py-0.5 text-slate-400 dark:border-slate-700 dark:text-slate-500">
            Fog of War
          </span>
        </div>
      </div>

      {/* Multi-Subject Switcher */}
      <div className="flex flex-wrap gap-1.5">
        {ALL_SUBJECT_SYLLABI.map((s) => (
          <button
            key={s.subject.slug}
            type="button"
            onClick={() => setSubjectSlug(s.subject.slug)}
            className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
              s.subject.slug === activeSyllabus.subject.slug
                ? "bg-indigo-600 text-white shadow-2xs"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
            }`}
          >
            {s.subject.short_name}
          </button>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {subjectByYear.map(({ year, items }) => (
          <div
            key={year}
            className="space-y-2 rounded-xl border border-slate-100 bg-slate-50/50 p-3 dark:border-slate-800 dark:bg-slate-950/60"
          >
            <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-200">
              <span>
                Year {year} {activeSyllabus.subject.short_name}
              </span>
              <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
                {items.length} topics
              </span>
            </div>
            <div className="space-y-1.5">
              {items.map((topic) => {
                const visual = getTopicVisualState(topic);
                return (
                  <div
                    key={topic.id}
                    className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-[11px] ${CELL_STYLES[visual.kind]}`}
                  >
                    <span className="truncate font-semibold" title={topic.title}>
                      {topic.title}
                    </span>
                    <span className="shrink-0 font-mono text-[10px] opacity-85">
                      {visual.kind === "strong"
                        ? "Strong"
                        : visual.kind === "rescue"
                          ? "Rescue"
                          : visual.kind === "fading"
                            ? "Fading"
                            : visual.kind === "flagged"
                              ? "Flagged"
                              : visual.kind === "locked"
                                ? "Locked"
                                : visual.kind === "unverified"
                                  ? "Unverified"
                                  : "Active"}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

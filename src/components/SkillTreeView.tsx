"use client";

import { useMemo, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Compass,
  Cpu,
  FlaskConical,
  GitBranch,
  Globe2,
  Landmark,
  Layers,
  LayoutList,
  Lock,
  Play,
  Scale,
  Sigma,
  Sparkles,
  Unlock,
} from "lucide-react";
import type { ReviewStateRecord, YearGroup } from "@/lib/types";
import type { DemoTopic } from "@/lib/demo-data";
import type { FlagRecord } from "@/lib/learning/escalation";
import { ALL_SUBJECT_SYLLABI, type SubjectSyllabus } from "@/lib/curriculum";
import type { ConstellationThemeId } from "@/lib/curriculum/themes";
import {
  ConstellationMap,
  type TopicVisualInfo,
} from "./ConstellationMap";

interface Props {
  activeSubjectSlug: string;
  onSelectSubject: (slug: string) => void;
  topics: DemoTopic[];
  reviewStates: Record<string, ReviewStateRecord>;
  openFlags: FlagRecord[];
  getTopicVisualState: (topic: DemoTopic) => TopicVisualInfo;
  onUnlockInClass: (topicId: string) => void;
  onTestOutPass: (topic: DemoTopic) => void;
  onOpenRecap: (topic: DemoTopic) => void;
  onStartPractice: (topic: DemoTopic) => void;
  onResolveFlagSelfRetry: (flag: FlagRecord) => void;
  themeId: ConstellationThemeId;
  onChangeTheme: (id: ConstellationThemeId) => void;
}

const SUBJECT_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  "ks3-maths": Sigma,
  "ks3-science": FlaskConical,
  "ks3-english": BookOpen,
  "ks3-history": Landmark,
  "ks3-geography": Globe2,
  "ks3-computing": Cpu,
  "ks3-rpe": Scale,
};

const LAYOUT_LABELS: Record<SubjectSyllabus["subject"]["tree_layout_type"], string> = {
  prerequisite_tree: "Prerequisite Tree",
  parallel_science: "3 Parallel Science Trees",
  thematic_clusters: "Thematic Clusters",
  timeline_spine: "Chronological Timeline Spine",
};

const STRAND_PILL_COLOURS = [
  "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30",
  "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
  "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30",
  "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30",
  "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30",
];

export function SkillTreeView({
  activeSubjectSlug,
  onSelectSubject,
  topics,
  reviewStates,
  openFlags,
  getTopicVisualState,
  onUnlockInClass,
  onTestOutPass,
  onOpenRecap,
  onStartPractice,
  onResolveFlagSelfRetry,
  themeId,
  onChangeTheme,
}: Props) {
  const [viewMode, setViewMode] = useState<"constellation" | "list">("constellation");
  const [selectedStrand, setSelectedStrand] = useState<string>("ALL");
  const [focusedTopicId, setFocusedTopicId] = useState<string | null>(null);
  const [scienceViewMode, setScienceViewMode] = useState<"strands" | "years">("strands");

  const activeSyllabus =
    ALL_SUBJECT_SYLLABI.find((s) => s.subject.slug === activeSubjectSlug) ??
    ALL_SUBJECT_SYLLABI[0];

  const subjectTopics = useMemo(
    () =>
      topics
        .filter((t) => t.subject_slug === activeSyllabus.subject.slug)
        .sort((a, b) => a.order_index - b.order_index),
    [topics, activeSyllabus.subject.slug]
  );

  const visibleTopics = useMemo(
    () =>
      selectedStrand === "ALL"
        ? subjectTopics
        : subjectTopics.filter((t) => t.strand === selectedStrand),
    [subjectTopics, selectedStrand]
  );

  const topicMap = useMemo(() => {
    const m = new Map<string, DemoTopic>();
    for (const t of subjectTopics) m.set(t.id, t);
    return m;
  }, [subjectTopics]);

  // Reverse map: which topics depend on a given topic?
  const dependentsMap = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const t of subjectTopics) {
      for (const preId of t.prerequisite_topic_ids) {
        const list = m.get(preId) ?? [];
        list.push(t.id);
        m.set(preId, list);
      }
    }
    return m;
  }, [subjectTopics]);

  const focusedTopic = focusedTopicId ? topicMap.get(focusedTopicId) ?? null : null;
  const focusedPrereqs = useMemo(
    () => new Set(focusedTopic?.prerequisite_topic_ids ?? []),
    [focusedTopic]
  );
  const focusedDependents = useMemo(
    () => new Set(focusedTopic ? dependentsMap.get(focusedTopic.id) ?? [] : []),
    [focusedTopic, dependentsMap]
  );
  const focusedConfusables = useMemo(
    () => new Set(focusedTopic?.confusable_topic_ids ?? []),
    [focusedTopic]
  );

  const strandColourMap = useMemo(() => {
    const m = new Map<string, string>();
    activeSyllabus.subject.strands.forEach((strand, idx) => {
      m.set(strand, STRAND_PILL_COLOURS[idx % STRAND_PILL_COLOURS.length]);
    });
    return m;
  }, [activeSyllabus.subject.strands]);

  function handleSubjectSwitch(slug: string) {
    onSelectSubject(slug);
    setSelectedStrand("ALL");
    setFocusedTopicId(null);
  }

  function renderTopicCard(topic: DemoTopic, showYearBadge = false) {
    const visual = getTopicVisualState(topic);
    const rs = reviewStates[topic.skill_id];
    const openFlag = openFlags.find((f) => f.skill_id === topic.skill_id);
    const dependents = dependentsMap.get(topic.id) ?? [];

    const isFocused = focusedTopicId === topic.id;
    const isPrereqOfFocused = focusedPrereqs.has(topic.id);
    const isDependentOfFocused = focusedDependents.has(topic.id);
    const isConfusableOfFocused = focusedConfusables.has(topic.id);
    const dimmedByFocus =
      focusedTopic !== null &&
      !isFocused &&
      !isPrereqOfFocused &&
      !isDependentOfFocused &&
      !isConfusableOfFocused;

    let ringClass =
      topic.unlock_state === "locked"
        ? "border-dashed border-slate-200 bg-slate-50/75 dark:border-slate-800 dark:bg-slate-900/50"
        : "border-slate-200 bg-white hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-900/80 dark:hover:border-indigo-500/60";

    if (isFocused) {
      ringClass =
        "border-indigo-600 bg-indigo-50/40 ring-2 ring-indigo-500/30 dark:border-indigo-400 dark:bg-indigo-950/40";
    } else if (isPrereqOfFocused) {
      ringClass =
        "border-amber-400 bg-amber-50/40 ring-2 ring-amber-400/30 dark:border-amber-400/70 dark:bg-amber-950/30";
    } else if (isDependentOfFocused) {
      ringClass =
        "border-emerald-400 bg-emerald-50/40 ring-2 ring-emerald-400/30 dark:border-emerald-400/70 dark:bg-emerald-950/30";
    } else if (isConfusableOfFocused) {
      ringClass =
        "border-fuchsia-400 bg-fuchsia-50/40 ring-2 ring-fuchsia-400/30 dark:border-fuchsia-400/70 dark:bg-fuchsia-950/30";
    }

    return (
      <div
        key={topic.id}
        className={`rounded-xl border p-3.5 transition ${ringClass} ${
          dimmedByFocus ? "opacity-40" : "opacity-100"
        }`}
      >
        {/* Highlight relation banner when inspecting links */}
        {isPrereqOfFocused && (
          <div className="mb-1.5 inline-flex items-center gap-1 rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-900 dark:bg-amber-500/20 dark:text-amber-300">
            Prerequisite for selected
          </div>
        )}
        {isDependentOfFocused && (
          <div className="mb-1.5 inline-flex items-center gap-1 rounded-md bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-300">
            Unlocks / builds on selected
          </div>
        )}
        {isConfusableOfFocused && (
          <div className="mb-1.5 inline-flex items-center gap-1 rounded-md bg-fuchsia-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-fuchsia-900 dark:bg-fuchsia-500/20 dark:text-fuchsia-300">
            Confusable (Interleaved contrast)
          </div>
        )}

        <div className="flex items-start justify-between gap-2">
          <h4 className="text-sm font-bold leading-snug text-slate-900 dark:text-slate-100">
            {topic.title}
          </h4>
          <span
            className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${visual.badgeClass}`}
          >
            {visual.label}
          </span>
        </div>

        {/* Metadata strip: term, strand, year, GCSE bridge */}
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="text-slate-500 dark:text-slate-400">{topic.school_term}</span>
          {showYearBadge && (
            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              Year {topic.year_group}
            </span>
          )}
          <span
            className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
              strandColourMap.get(topic.strand) ??
              "bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700"
            }`}
          >
            {topic.strand}
          </span>
          {topic.gcse_bridge && (
            <span className="rounded bg-violet-100 px-1.5 py-0.5 text-[10px] font-bold text-violet-800 dark:bg-violet-500/20 dark:text-violet-300">
              GCSE Start
            </span>
          )}
          {topic.template_id && (
            <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300">
              Live Generator
            </span>
          )}
        </div>

        {/* Set texts / Case studies / Sources */}
        {topic.reference_materials.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">
            {topic.reference_materials.map((ref) => (
              <span
                key={ref.title}
                className="rounded-md bg-amber-50/80 px-2 py-0.5 text-[10px] font-medium text-amber-900 ring-1 ring-amber-200/70 dark:bg-amber-500/15 dark:text-amber-200 dark:ring-amber-500/30"
              >
                {ref.material_type === "set_text"
                  ? "Text: "
                  : ref.material_type === "case_study"
                    ? "Case Study: "
                    : "Source: "}
                {ref.title}
              </span>
            ))}
          </div>
        )}

        {/* Prerequisite / Dependent / Confusable link counts */}
        {(topic.prerequisite_topic_ids.length > 0 ||
          dependents.length > 0 ||
          topic.confusable_topic_ids.length > 0) && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            <button
              type="button"
              onClick={() =>
                setFocusedTopicId((prev) => (prev === topic.id ? null : topic.id))
              }
              className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-medium transition ${
                isFocused
                  ? "bg-indigo-600 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-indigo-50 hover:text-indigo-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-indigo-500/20 dark:hover:text-indigo-300"
              }`}
            >
              <GitBranch className="h-3 w-3" />
              {isFocused
                ? "Clear path"
                : `${topic.prerequisite_topic_ids.length} prereq · ${dependents.length} next`}
            </button>
            <span className="text-[10px] text-slate-400 dark:text-slate-500">
              {topic.principles.length} principle{topic.principles.length === 1 ? "" : "s"} ·{" "}
              {topic.skills.length} skill{topic.skills.length === 1 ? "" : "s"}
            </span>
          </div>
        )}

        {/* Actions */}
        <div className="mt-3 flex flex-wrap gap-1.5">
          {topic.unlock_state === "locked" ? (
            <>
              <button
                type="button"
                onClick={() => onUnlockInClass(topic.id)}
                className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-500/20 dark:text-indigo-300 dark:hover:bg-indigo-500/30"
              >
                <Unlock className="h-3 w-3" />
                We did this in class
              </button>
              <button
                type="button"
                onClick={() => onOpenRecap(topic)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <Lock className="h-3 w-3" />
                Preview
              </button>
            </>
          ) : openFlag ? (
            <button
              type="button"
              onClick={() => onResolveFlagSelfRetry(openFlag)}
              className="inline-flex items-center gap-1 rounded-lg bg-purple-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-purple-700"
            >
              <Sparkles className="h-3 w-3" />
              I think I get it now
            </button>
          ) : (
            <>
              {topic.template_id ? (
                <button
                  type="button"
                  onClick={() => onStartPractice(topic)}
                  className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  <Play className="h-3 w-3" />
                  Practise
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onOpenRecap(topic)}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-semibold text-white hover:bg-slate-900 dark:bg-slate-700 dark:hover:bg-slate-600"
                >
                  <BookOpen className="h-3 w-3" />
                  Recap &amp; Cards
                </button>
              )}
              {topic.template_id && (
                <button
                  type="button"
                  onClick={() => onOpenRecap(topic)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <BookOpen className="h-3 w-3" />
                  Recap
                </button>
              )}
              {rs && rs.stability < 10 && (
                <button
                  type="button"
                  onClick={() => onTestOutPass(topic)}
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-500/25"
                >
                  Test Out (12d)
                </button>
              )}
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Subject Selector Strip */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <Compass className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            <span>TGGS KS3 Subjects ({ALL_SUBJECT_SYLLABI.length})</span>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {topics.length} total topics across Years 7–9
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          {ALL_SUBJECT_SYLLABI.map((s) => {
            const Icon = SUBJECT_ICONS[s.subject.slug] ?? Layers;
            const isActive = s.subject.slug === activeSyllabus.subject.slug;
            const count = topics.filter(
              (t) => t.subject_slug === s.subject.slug
            ).length;
            return (
              <button
                key={s.subject.slug}
                type="button"
                onClick={() => handleSubjectSwitch(s.subject.slug)}
                className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  isActive
                    ? "border-indigo-600 bg-indigo-600 text-white shadow-xs"
                    : "border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-300 hover:bg-white dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:border-indigo-500 dark:hover:bg-slate-800"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{s.subject.short_name}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                    isActive
                      ? "bg-white/20 text-white"
                      : "bg-slate-200/80 text-slate-600 dark:bg-slate-700 dark:text-slate-300"
                  }`}
                >
                  {count}
                </span>
                {s.subject.phase === "pilot_v1" && (
                  <span
                    className={`rounded px-1 py-0.5 text-[9px] font-bold uppercase ${
                      isActive
                        ? "bg-emerald-400/25 text-emerald-100"
                        : "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300"
                    }`}
                  >
                    Pilot v1
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Subject Overview Header + Strand Filters */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                {activeSyllabus.subject.name}
              </h2>
              <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
                {LAYOUT_LABELS[activeSyllabus.subject.tree_layout_type]}
              </span>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {activeSyllabus.subject.school} KS3 (Y7–Y9)
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              {activeSyllabus.subject.description}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Constellation vs List / Audit Toggle */}
            <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-semibold dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setViewMode("constellation")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 transition ${
                  viewMode === "constellation"
                    ? "bg-white text-indigo-700 shadow-2xs dark:bg-slate-700 dark:text-indigo-300"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                Constellation
              </button>
              <button
                type="button"
                onClick={() => setViewMode("list")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 transition ${
                  viewMode === "list"
                    ? "bg-white text-indigo-700 shadow-2xs dark:bg-slate-700 dark:text-indigo-300"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                }`}
              >
                <LayoutList className="h-3.5 w-3.5" />
                List / Audit
              </button>
            </div>

            {viewMode === "list" &&
              activeSyllabus.subject.tree_layout_type === "parallel_science" && (
                <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-semibold dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => setScienceViewMode("strands")}
                    className={`rounded-lg px-2.5 py-1 transition ${
                      scienceViewMode === "strands"
                        ? "bg-white text-indigo-700 shadow-2xs dark:bg-slate-700 dark:text-indigo-300"
                        : "text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    3 Parallel Strands
                  </button>
                  <button
                    type="button"
                    onClick={() => setScienceViewMode("years")}
                    className={`rounded-lg px-2.5 py-1 transition ${
                      scienceViewMode === "years"
                        ? "bg-white text-indigo-700 shadow-2xs dark:bg-slate-700 dark:text-indigo-300"
                        : "text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    By Year (7–9)
                  </button>
                </div>
              )}
          </div>
        </div>

        {/* Strand filter pills */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3 dark:border-slate-800">
          <span className="mr-1 text-[11px] font-semibold text-slate-400 dark:text-slate-500">
            Strand:
          </span>
          <button
            type="button"
            onClick={() => setSelectedStrand("ALL")}
            className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
              selectedStrand === "ALL"
                ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
            }`}
          >
            All ({subjectTopics.length})
          </button>
          {activeSyllabus.subject.strands.map((strand) => {
            const count = subjectTopics.filter((t) => t.strand === strand).length;
            return (
              <button
                key={strand}
                type="button"
                onClick={() => setSelectedStrand(strand)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  selectedStrand === strand
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                }`}
              >
                {strand} ({count})
              </button>
            );
          })}
        </div>

        {/* Focused Dependency Inspector Banner (List/Audit mode) */}
        {viewMode === "list" && focusedTopic && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-indigo-50/70 px-3 py-2 text-xs dark:border-indigo-500/30 dark:bg-indigo-950/40">
            <div className="flex flex-wrap items-center gap-2 text-slate-700 dark:text-slate-300">
              <span className="font-bold text-indigo-900 dark:text-indigo-200">
                Inspecting: {focusedTopic.title}
              </span>
              <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-semibold text-amber-900 dark:bg-amber-500/20 dark:text-amber-300">
                {focusedPrereqs.size} Prerequisite{focusedPrereqs.size === 1 ? "" : "s"}
              </span>
              <ArrowRight className="h-3 w-3 text-slate-400 dark:text-slate-500" />
              <span className="inline-flex items-center gap-1 rounded bg-emerald-100 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-300">
                {focusedDependents.size} Unlocks Next
              </span>
              {focusedConfusables.size > 0 && (
                <span className="inline-flex items-center gap-1 rounded bg-fuchsia-100 px-1.5 py-0.5 text-[11px] font-semibold text-fuchsia-900 dark:bg-fuchsia-500/20 dark:text-fuchsia-300">
                  {focusedConfusables.size} Confusable
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setFocusedTopicId(null)}
              className="font-semibold text-indigo-700 hover:underline dark:text-indigo-300"
            >
              Clear highlight
            </button>
          </div>
        )}
      </div>

      {/* PRIMARY VIEW: STARLIGHT CONSTELLATION MAP */}
      {viewMode === "constellation" ? (
        <ConstellationMap
          syllabus={activeSyllabus}
          topics={subjectTopics}
          selectedStrand={selectedStrand}
          reviewStates={reviewStates}
          openFlags={openFlags}
          themeId={themeId}
          onChangeTheme={onChangeTheme}
          getTopicVisualState={getTopicVisualState}
          onUnlockInClass={onUnlockInClass}
          onTestOutPass={onTestOutPass}
          onOpenRecap={onOpenRecap}
          onStartPractice={onStartPractice}
          onResolveFlagSelfRetry={onResolveFlagSelfRetry}
        />
      ) : activeSyllabus.subject.tree_layout_type === "parallel_science" &&
        scienceViewMode === "strands" &&
      selectedStrand === "ALL" ? (
        <div className="grid gap-5 md:grid-cols-3">
          {activeSyllabus.subject.strands.map((strand) => {
            const strandTopics = visibleTopics.filter((t) => t.strand === strand);
            return (
              <section
                key={strand}
                className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-center justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">{strand}</h3>
                  <span className="text-xs text-slate-400 dark:text-slate-500">
                    Y7 → Y8 → Y9 GCSE ({strandTopics.length})
                  </span>
                </div>
                <div className="space-y-3">
                  {strandTopics.map((topic) => renderTopicCard(topic, true))}
                </div>
              </section>
            );
          })}
        </div>
      ) : activeSyllabus.subject.tree_layout_type === "timeline_spine" ? (
        /* LAYOUT 2: HISTORY CHRONOLOGICAL TIMELINE SPINE */
        <div className="relative space-y-4 pl-6 before:absolute before:bottom-4 before:left-2.5 before:top-4 before:w-0.5 before:bg-indigo-200 dark:before:bg-indigo-500/40">
          {visibleTopics.map((topic) => (
            <div key={topic.id} className="relative">
              <div className="absolute -left-[22px] top-4 h-3.5 w-3.5 rounded-full border-2 border-indigo-600 bg-white dark:border-indigo-400 dark:bg-slate-950" />
              {renderTopicCard(topic, true)}
            </div>
          ))}
        </div>
      ) : (
        /* LAYOUT 3: MULTI-YEAR COLUMNS (Years 7, 8, 9) */
        <div className="grid gap-5 md:grid-cols-3">
          {([7, 8, 9] as YearGroup[]).map((year) => {
            const yearTopics = visibleTopics.filter((t) => t.year_group === year);
            return (
              <section
                key={year}
                className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-center justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Year {year} {activeSyllabus.subject.short_name}
                  </h3>
                  <span className="text-xs text-slate-400 dark:text-slate-500">
                    {year === 7
                      ? `Unverified (${yearTopics.length})`
                      : year === 8
                        ? `Current Year (${yearTopics.length})`
                        : `Fog of War (${yearTopics.length})`}
                  </span>
                </div>
                {yearTopics.length === 0 ? (
                  <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-400 dark:bg-slate-800/60 dark:text-slate-500">
                    No topics in this strand for Year {year}.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {yearTopics.map((topic) => renderTopicCard(topic, false))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

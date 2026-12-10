"use client";

import { useMemo, useState } from "react";
import {
  BookOpen,
  CheckCircle2,
  Database,
  FileDiff,
  FlaskConical,
  GitBranch,
  MapPin,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import type { DifficultyTier, GeneratedQuestion } from "@/lib/types";
import type { DemoTopic } from "@/lib/demo-data";
import { ALL_SUBJECT_SYLLABI, getSubjectSyllabus } from "@/lib/curriculum";
import {
  computeSyllabusDiff,
  type SyllabusDiffReport,
} from "@/lib/curriculum/diff-merge";
import type { ProposedTopicLink } from "@/lib/ai/claude-client";
import { GeometryDiagram } from "./GeometryDiagram";
import { PinLabelEditor } from "./PinLabelEditor";
import { ReferenceMaterialsManager } from "./ReferenceMaterialsManager";
import { formatMathDisplay } from "@/lib/math/display";

interface Props {
  topics: DemoTopic[];
}

export function ParentContentTools({ topics }: Props) {
  const [subTab, setSubTab] = useState<
    "bank" | "importer" | "linker" | "pins" | "refs"
  >("bank");
  const [bankSubject, setBankSubject] = useState<
    "ks3-maths" | "ks3-science" | "ks3-computing"
  >("ks3-maths");
  const [yearFilter, setYearFilter] = useState<"ALL" | 7 | 8 | 9>("ALL");
  const [previewTier, setPreviewTier] = useState<DifficultyTier>(2);
  const [previewQuestion, setPreviewQuestion] =
    useState<GeneratedQuestion | null>(null);
  const [previewTitle, setPreviewTitle] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  // Diff-safe importer state
  const [importJson, setImportJson] = useState("");
  const [diffReport, setDiffReport] = useState<SyllabusDiffReport | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);

  // Pass-2 Linker state
  const [linkerSubject, setLinkerSubject] = useState<string>("ks3-maths");
  const [linkerLoading, setLinkerLoading] = useState(false);
  const [linkerMode, setLinkerMode] = useState<string | null>(null);
  const [proposedLinks, setProposedLinks] = useState<ProposedTopicLink[]>([]);
  const [approvedLinkKeys, setApprovedLinkKeys] = useState<Record<string, boolean>>({});
  const [persistMessage, setPersistMessage] = useState<string | null>(null);
  const [savingPersist, setSavingPersist] = useState(false);

  async function handleApplyDiffToDb() {
    if (!diffReport?.valid || !diffReport.parsedTopics || savingPersist) return;
    setSavingPersist(true);
    setPersistMessage(null);
    try {
      const res = await fetch("/api/parent/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "apply_syllabus_diff",
          subject_slug: diffReport.subjectSlug ?? "ks3-maths",
          topics: diffReport.parsedTopics,
        }),
      });
      const data = await res.json();
      setPersistMessage(
        data.persisted
          ? `Saved ${data.topicsUpserted} topic(s) to Supabase without orphaning FSRS history.`
          : data.message ?? data.error ?? "Validated diff cleanly."
      );
    } finally {
      setSavingPersist(false);
    }
  }

  async function handleSaveApprovedLinksToDb() {
    const approved = proposedLinks.filter((lnk) => {
      const key = `${lnk.topic_slug}:${lnk.related_topic_slug}:${lnk.link_type}`;
      return Boolean(approvedLinkKeys[key]);
    });
    if (approved.length === 0 || savingPersist) return;
    setSavingPersist(true);
    setPersistMessage(null);
    try {
      const res = await fetch("/api/parent/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_approved_links",
          subject_slug: linkerSubject,
          links: approved.map((l) => ({
            topic_slug: l.topic_slug,
            related_topic_slug: l.related_topic_slug,
            link_type: l.link_type,
          })),
        }),
      });
      const data = await res.json();
      setPersistMessage(
        data.persisted
          ? `Saved ${data.linksSaved} approved link(s) to Supabase.`
          : data.message ?? data.error ?? "Approved links validated."
      );
    } finally {
      setSavingPersist(false);
    }
  }

  async function runPass2Linker() {
    setLinkerLoading(true);
    setProposedLinks([]);
    try {
      const res = await fetch("/api/ai/propose-links", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject_slug: linkerSubject }),
      });
      const data = await res.json();
      setLinkerMode(data.mode ?? null);
      setProposedLinks(Array.isArray(data.links) ? data.links : []);
    } finally {
      setLinkerLoading(false);
    }
  }

  const bankTopics = useMemo(
    () =>
      topics
        .filter((t) => t.subject_slug === bankSubject && Boolean(t.template_id))
        .filter((t) => yearFilter === "ALL" || t.year_group === yearFilter)
        .sort((a, b) => a.year_group - b.year_group || a.order_index - b.order_index),
    [topics, bankSubject, yearFilter]
  );

  async function inspectTemplate(topic: DemoTopic) {
    if (!topic.template_id) return;
    setPreviewLoading(true);
    setPreviewTitle(topic.title);
    try {
      const res = await fetch("/api/question", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          template_id: topic.template_id,
          difficulty: previewTier,
          seed: Math.floor(Math.random() * 900_000),
        }),
      });
      const data = await res.json();
      setPreviewQuestion(data.question as GeneratedQuestion);
    } finally {
      setPreviewLoading(false);
    }
  }

  function loadSampleDiff() {
    const maths = getSubjectSyllabus("ks3-maths");
    if (!maths) return;
    const sample = maths.topics.find(
      (t) => t.slug === "y8-maths-angles-parallel-polygons"
    );
    if (!sample) return;

    const patch = {
      subject_slug: "ks3-maths",
      topics: [
        {
          ...sample,
          school_term: "Year 8 Spring",
        },
        {
          slug: "y8-maths-bearings-scale",
          title: "Bearings & Scale Drawings",
          year_group: 8,
          school_term: "Year 8 Summer",
          order_index: 99,
          strand: "Geometry & Measures",
          recap_markdown:
            "Bearings are measured clockwise from North and always written with 3 figures.",
          prerequisite_slugs: ["y8-maths-angles-parallel-polygons"],
          confusable_with_slugs: [],
          reference_materials: [],
          principles: [
            {
              slug: "three-figure-bearings",
              prompt: "State the three rules for measuring a bearing.",
              answer:
                "Measure from North, turn clockwise, and write as a 3-digit angle.",
            },
          ],
          skills: [
            {
              slug: "calculate-back-bearings",
              description: "Calculate forward and back bearings using parallel line rules.",
              difficulty_band: "core",
              depends_on_principle_slugs: ["three-figure-bearings"],
              misconception_tags: ["measured-anticlockwise"],
            },
          ],
        },
      ],
    };

    const text = JSON.stringify(patch, null, 2);
    setImportJson(text);
    setParseError(null);
    setDiffReport(computeSyllabusDiff(maths, patch));
  }

  function runDiffPreview() {
    setParseError(null);
    const maths = getSubjectSyllabus("ks3-maths");
    if (!maths) return;
    try {
      const parsed = JSON.parse(importJson);
      setDiffReport(computeSyllabusDiff(maths, parsed));
    } catch {
      setDiffReport(null);
      setParseError("Invalid JSON syntax—check quotes, commas, and braces.");
    }
  }

  return (
    <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Curriculum &amp; Question Bank Tools
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Audit live auto-verified generators or preview diff-safe syllabus updates without risking FSRS history.
          </p>
        </div>

        <div className="flex flex-wrap rounded-xl bg-slate-100 p-1 text-xs font-semibold dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setSubTab("bank")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
              subTab === "bank"
                ? "bg-white text-indigo-700 shadow-2xs dark:bg-slate-700 dark:text-indigo-300"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
            }`}
          >
            <Database className="h-3.5 w-3.5" />
            Template Bank ({topics.filter((t) => Boolean(t.template_id)).length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab("importer")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
              subTab === "importer"
                ? "bg-white text-indigo-700 shadow-2xs dark:bg-slate-700 dark:text-indigo-300"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
            }`}
          >
            <FileDiff className="h-3.5 w-3.5" />
            Pass-1 Importer
          </button>
          <button
            type="button"
            onClick={() => setSubTab("linker")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
              subTab === "linker"
                ? "bg-white text-indigo-700 shadow-2xs dark:bg-slate-700 dark:text-indigo-300"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
            }`}
          >
            <GitBranch className="h-3.5 w-3.5" />
            Pass-2 Linker
          </button>
          <button
            type="button"
            onClick={() => setSubTab("pins")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
              subTab === "pins"
                ? "bg-white text-indigo-700 shadow-2xs dark:bg-slate-700 dark:text-indigo-300"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
            }`}
          >
            <MapPin className="h-3.5 w-3.5" />
            Pin Studio
          </button>
          <button
            type="button"
            onClick={() => setSubTab("refs")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
              subTab === "refs"
                ? "bg-white text-indigo-700 shadow-2xs dark:bg-slate-700 dark:text-indigo-300"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            References
          </button>
        </div>
      </div>

      {subTab === "pins" ? (
        <PinLabelEditor topics={topics} />
      ) : subTab === "refs" ? (
        <ReferenceMaterialsManager topics={topics} />
      ) : subTab === "linker" ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              {ALL_SUBJECT_SYLLABI.map((s) => (
                <button
                  key={s.subject.slug}
                  type="button"
                  onClick={() => {
                    setLinkerSubject(s.subject.slug);
                    setProposedLinks([]);
                    setLinkerMode(null);
                  }}
                  className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                    linkerSubject === s.subject.slug
                      ? "bg-indigo-600 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                  }`}
                >
                  {s.subject.short_name}
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={linkerLoading}
              onClick={runPass2Linker}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-40 dark:bg-indigo-600 dark:hover:bg-indigo-500"
            >
              <GitBranch className="h-3.5 w-3.5" />
              {linkerLoading ? "Analysing..." : "Propose Cross-Year & Confusable Links"}
            </button>
          </div>

          {linkerMode && (
            <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs dark:border-slate-700 dark:bg-slate-800/60">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-800 dark:text-slate-100">
                  Proposed Links ({proposedLinks.length})
                </span>
                <span className="rounded bg-white px-2 py-0.5 font-mono text-[10px] text-slate-600 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700">
                  Engine: {linkerMode === "ai_haiku" ? "Claude Haiku" : "Deterministic Spiral Analyser"}
                </span>
              </div>
              {proposedLinks.length === 0 ? (
                <p className="text-slate-600 dark:text-slate-300">
                  No additional missing cross-year or confusable links detected for this subject—your link graph is already comprehensive!
                </p>
              ) : (
                <div className="space-y-2">
                  {proposedLinks.map((lnk) => {
                    const key = `${lnk.topic_slug}:${lnk.related_topic_slug}:${lnk.link_type}`;
                    const approved = Boolean(approvedLinkKeys[key]);
                    return (
                      <div
                        key={key}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white p-3 ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-700"
                      >
                        <div className="space-y-0.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                                lnk.link_type === "prerequisite"
                                  ? "bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-300"
                                  : "bg-fuchsia-100 text-fuchsia-900 dark:bg-fuchsia-500/20 dark:text-fuchsia-300"
                              }`}
                            >
                              {lnk.link_type}
                            </span>
                            <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                              {lnk.topic_slug} → {lnk.related_topic_slug}
                            </span>
                          </div>
                          <p className="text-slate-600 dark:text-slate-400">{lnk.rationale}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setApprovedLinkKeys((prev) => ({
                              ...prev,
                              [key]: !prev[key],
                            }))
                          }
                          className={`rounded-lg px-3 py-1 text-[11px] font-semibold transition ${
                            approved
                              ? "bg-emerald-600 text-white"
                              : "bg-slate-100 text-slate-700 hover:bg-emerald-50 hover:text-emerald-800 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-emerald-500/20 dark:hover:text-emerald-300"
                          }`}
                        >
                          {approved ? "Approved ✓" : "Approve"}
                        </button>
                      </div>
                    );
                  })}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-2 dark:border-slate-700">
                    <button
                      type="button"
                      disabled={
                        savingPersist ||
                        !Object.values(approvedLinkKeys).some(Boolean)
                      }
                      onClick={handleSaveApprovedLinksToDb}
                      className="rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-40"
                    >
                      {savingPersist ? "Saving..." : "Save Approved Links to DB"}
                    </button>
                    {persistMessage && (
                      <span className="text-[11px] font-medium text-indigo-700 dark:text-indigo-300">
                        {persistMessage}
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      ) : subTab === "bank" ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {/* Left: Filterable Template List */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              {(
                [
                  { slug: "ks3-maths", label: "Maths" },
                  { slug: "ks3-science", label: "Science" },
                  { slug: "ks3-computing", label: "Computing" },
                ] as const
              ).map((s) => (
                <button
                  key={s.slug}
                  type="button"
                  onClick={() => setBankSubject(s.slug)}
                  className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                    bankSubject === s.slug
                      ? "bg-indigo-600 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1">
                {(["ALL", 7, 8, 9] as const).map((y) => (
                  <button
                    key={String(y)}
                    type="button"
                    onClick={() => setYearFilter(y)}
                    className={`rounded-lg px-2 py-1 font-semibold ${
                      yearFilter === y
                        ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                    }`}
                  >
                    {y === "ALL" ? "All Years" : `Y${y}`}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1">
                <span className="text-slate-400 dark:text-slate-500">Tier:</span>
                {([1, 2, 3] as DifficultyTier[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setPreviewTier(t)}
                    className={`rounded-lg px-2 py-1 font-mono font-bold ${
                      previewTier === t
                        ? "bg-indigo-600 text-white"
                        : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                    }`}
                  >
                    T{t}
                  </button>
                ))}
              </div>
            </div>

            <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
              {bankTopics.map((topic) => (
                <div
                  key={topic.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800/60"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-slate-900 dark:text-slate-100">
                      Y{topic.year_group} • {topic.title}
                    </p>
                    <p className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                      {topic.template_id}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => inspectTemplate(topic)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-indigo-700 ring-1 ring-slate-200 hover:bg-indigo-50 dark:bg-slate-900 dark:text-indigo-300 dark:ring-slate-700 dark:hover:bg-indigo-950/50"
                  >
                    <FlaskConical className="h-3 w-3" />
                    Inspect
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Right: Live Verified Question Inspector */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/60">
            {previewLoading ? (
              <p className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
                Running Compute Engine verification gate...
              </p>
            ) : previewQuestion ? (
              <div className="space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-slate-900 dark:text-slate-100">{previewTitle}</span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300">
                    <ShieldCheck className="h-3 w-3" />
                    {previewQuestion.status} • {previewQuestion.answer_spec.check_mode}
                  </span>
                </div>
                <p className="rounded-lg bg-white p-3 text-sm font-semibold text-slate-900 shadow-2xs dark:bg-slate-900 dark:text-slate-100">
                  {previewQuestion.prompt_markdown}
                </p>
                {previewQuestion.diagram_spec && (
                  <GeometryDiagram spec={previewQuestion.diagram_spec} />
                )}
                <div className="rounded-lg bg-emerald-50 p-2.5 text-emerald-950 dark:bg-emerald-950/40 dark:text-emerald-200">
                  <strong>Expected:</strong>{" "}
                  <span className="font-mono font-bold">
                    {formatMathDisplay(
                      previewQuestion.answer_spec.expected_latex,
                      previewQuestion.answer_spec.unit
                    )}
                  </span>
                </div>
                <div className="space-y-1">
                  <p className="font-bold text-slate-600 dark:text-slate-300">
                    Verified Distractors ({previewQuestion.distractors_json.length}):
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {previewQuestion.distractors_json.map((d, i) => (
                      <span
                        key={i}
                        className="rounded-md bg-white px-2 py-1 font-mono text-[11px] text-rose-700 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-rose-300 dark:ring-slate-700"
                      >
                        {formatMathDisplay(d.latex)} ({d.misconception_tag ?? "trap"})
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex h-full min-h-[180px] flex-col items-center justify-center text-center text-xs text-slate-500 dark:text-slate-400">
                <RefreshCw className="mb-2 h-5 w-5 text-slate-400 dark:text-slate-500" />
                <p>Click &ldquo;Inspect&rdquo; on any template to generate and verify a live sample question.</p>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Paste a Pass-1 JSON syllabus update for <code className="font-mono">ks3-maths</code> to preview slug-matched changes before saving.
            </p>
            <button
              type="button"
              onClick={loadSampleDiff}
              className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-500/20 dark:text-indigo-300 dark:hover:bg-indigo-500/30"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Load Sample Diff Preview
            </button>
          </div>

          <textarea
            rows={6}
            value={importJson}
            onChange={(e) => setImportJson(e.target.value)}
            placeholder='{"subject_slug": "ks3-maths", "topics": [...]}'
            className="w-full rounded-xl border border-slate-300 bg-white p-3 font-mono text-xs text-slate-800 outline-none placeholder:text-slate-400 focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-indigo-400"
          />

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!importJson.trim()}
              onClick={runDiffPreview}
              className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-40 dark:bg-indigo-600 dark:hover:bg-indigo-500"
            >
              Preview Diff &amp; Check FSRS Safety
            </button>
            {parseError && (
              <span className="text-xs font-medium text-rose-700 dark:text-rose-400">{parseError}</span>
            )}
          </div>

          {diffReport && (
            <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs dark:border-slate-700 dark:bg-slate-800/60">
              {!diffReport.valid ? (
                <div className="space-y-1 text-rose-700 dark:text-rose-400">
                  <p className="font-bold">Validation issues found:</p>
                  {diffReport.errors.map((err, i) => (
                    <p key={i}>• {err}</p>
                  ))}
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center gap-2 font-semibold">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    <span className="text-emerald-800 dark:text-emerald-300">
                      Schema valid — 0 orphaned FSRS histories!
                    </span>
                    <span className="rounded bg-emerald-100 px-2 py-0.5 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300">
                      +{diffReport.summary.added} Added
                    </span>
                    <span className="rounded bg-amber-100 px-2 py-0.5 text-amber-900 dark:bg-amber-500/20 dark:text-amber-300">
                      ~{diffReport.summary.updated} Updated
                    </span>
                    <span className="rounded bg-slate-200 px-2 py-0.5 text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                      {diffReport.summary.retainedNotInImport} Safely Retained
                    </span>
                  </div>
                  <div className="max-h-48 space-y-1.5 overflow-y-auto pt-1">
                    {diffReport.items
                      .filter((i) => i.status !== "retained_not_in_import")
                      .map((item) => (
                        <div
                          key={item.slug}
                          className="rounded-lg bg-white p-2.5 ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-700"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-slate-900 dark:text-slate-100">
                              {item.title}
                            </span>
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                                item.status === "added"
                                  ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300"
                                  : item.status === "updated"
                                    ? "bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-300"
                                    : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                              }`}
                            >
                              {item.status}
                            </span>
                          </div>
                          {item.changes.length > 0 && (
                            <p className="mt-1 text-slate-600 dark:text-slate-400">
                              {item.changes.join(" • ")}
                            </p>
                          )}
                        </div>
                      ))}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-2 dark:border-slate-700">
                    <button
                      type="button"
                      disabled={savingPersist}
                      onClick={handleApplyDiffToDb}
                      className="rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-40"
                    >
                      {savingPersist ? "Applying..." : "Apply Diff to Syllabus DB"}
                    </button>
                    {persistMessage && (
                      <span className="text-[11px] font-medium text-indigo-700 dark:text-indigo-300">
                        {persistMessage}
                      </span>
                    )}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

"use client";

import { useEffect, useMemo, useState } from "react";
import { BookOpen, CheckCircle2, Plus, Trash2 } from "lucide-react";
import { ALL_SUBJECT_SYLLABI } from "@/lib/curriculum";
import type { DemoTopic } from "@/lib/demo-data";
import {
  loadCustomReferenceMaterials,
  saveCustomReferenceMaterials,
  type CustomReferenceMaterial,
  type ReferenceMaterialType,
} from "@/lib/storage/parent-assets";

interface Props {
  topics: DemoTopic[];
}

const MATERIAL_TYPES: { id: ReferenceMaterialType; label: string }[] = [
  { id: "set_text", label: "English Set Text / Extract" },
  { id: "case_study", label: "Geography Case Study" },
  { id: "historical_source", label: "Historical Source" },
  { id: "religious_text", label: "RPE / Philosophical Text" },
  { id: "other", label: "Other Reference" },
];

export function ReferenceMaterialsManager({ topics }: Props) {
  const [filterSubject, setFilterSubject] = useState<string>("ALL");
  const [customRefs, setCustomRefs] = useState<CustomReferenceMaterial[]>([]);

  // Form state
  const [subjectSlug, setSubjectSlug] = useState<string>("ks3-english");
  const [topicSlug, setTopicSlug] = useState<string>("all");
  const [materialType, setMaterialType] =
    useState<ReferenceMaterialType>("set_text");
  const [title, setTitle] = useState("");
  const [authorOrSource, setAuthorOrSource] = useState("");
  const [pastedExtracts, setPastedExtracts] = useState("");
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    setCustomRefs(loadCustomReferenceMaterials());
  }, []);

  const builtInRefs = useMemo(() => {
    const rows: {
      id: string;
      subjectSlug: string;
      subjectName: string;
      topicTitle: string;
      yearGroup: number;
      materialType: string;
      title: string;
      authorOrSource?: string;
    }[] = [];

    for (const s of ALL_SUBJECT_SYLLABI) {
      for (const t of s.topics) {
        for (const r of t.reference_materials ?? []) {
          rows.push({
            id: `${t.slug}-${r.title}`,
            subjectSlug: s.subject.slug,
            subjectName: s.subject.short_name,
            topicTitle: t.title,
            yearGroup: t.year_group,
            materialType: r.material_type,
            title: r.title,
            authorOrSource: r.author_or_source,
          });
        }
      }
    }
    return rows;
  }, []);

  const filteredBuiltIn = useMemo(
    () =>
      filterSubject === "ALL"
        ? builtInRefs
        : builtInRefs.filter((r) => r.subjectSlug === filterSubject),
    [builtInRefs, filterSubject]
  );

  const filteredCustom = useMemo(
    () =>
      filterSubject === "ALL"
        ? customRefs
        : customRefs.filter((r) => r.subject_slug === filterSubject),
    [customRefs, filterSubject]
  );

  const formTopics = useMemo(
    () =>
      topics
        .filter((t) => t.subject_slug === subjectSlug)
        .sort((a, b) => a.year_group - b.year_group || a.order_index - b.order_index),
    [topics, subjectSlug]
  );

  function handleAddReference(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    const entry: CustomReferenceMaterial = {
      id: `custom-ref-${Date.now()}`,
      subject_slug: subjectSlug,
      topic_slug: topicSlug,
      material_type: materialType,
      title: title.trim(),
      author_or_source: authorOrSource.trim(),
      pasted_extracts: pastedExtracts.trim(),
      created_at: new Date().toISOString(),
    };
    const next = [entry, ...customRefs];
    setCustomRefs(next);
    saveCustomReferenceMaterials(next);
    setTitle("");
    setAuthorOrSource("");
    setPastedExtracts("");
    setSavedMsg(
      `Added "${entry.title}" — it is now visible inside the student's Interactive Lab!`
    );
  }

  function handleDeleteCustom(id: string) {
    const next = customRefs.filter((r) => r.id !== id);
    setCustomRefs(next);
    saveCustomReferenceMaterials(next);
  }

  return (
    <div className="space-y-4 text-xs">
      <p className="text-slate-600">
        Browse all {builtInRefs.length} built-in TGGS set texts, Geography case studies, and History sources, or paste your own classroom extracts and quotation sheets to appear right inside the Interactive Lab.
      </p>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Left: Add Custom Reference Material Form */}
        <form
          onSubmit={handleAddReference}
          className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4"
        >
          <div className="inline-flex items-center gap-1.5 font-bold text-slate-900">
            <Plus className="h-3.5 w-3.5 text-indigo-600" />
            <span>Add Custom Set Text / Case Study / Source</span>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <label className="space-y-1">
              <span className="font-semibold text-slate-700">Subject</span>
              <select
                value={subjectSlug}
                onChange={(e) => {
                  setSubjectSlug(e.target.value);
                  setTopicSlug("all");
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-indigo-500"
              >
                {ALL_SUBJECT_SYLLABI.map((s) => (
                  <option key={s.subject.slug} value={s.subject.slug}>
                    {s.subject.short_name}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="font-semibold text-slate-700">Material Type</span>
              <select
                value={materialType}
                onChange={(e) =>
                  setMaterialType(e.target.value as ReferenceMaterialType)
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-indigo-500"
              >
                {MATERIAL_TYPES.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="block space-y-1">
            <span className="font-semibold text-slate-700">Attach to Topic</span>
            <select
              value={topicSlug}
              onChange={(e) => setTopicSlug(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-indigo-500"
            >
              <option value="all">All topics in subject</option>
              {formTopics.map((t) => (
                <option key={t.slug} value={t.slug}>
                  Y{t.year_group} • {t.title}
                </option>
              ))}
            </select>
          </label>

          <div className="grid gap-2 sm:grid-cols-2">
            <label className="space-y-1">
              <span className="font-semibold text-slate-700">Title *</span>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Macbeth Act 1 Scene 7"
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-indigo-500"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-700">
                Author / Source
              </span>
              <input
                type="text"
                value={authorOrSource}
                onChange={(e) => setAuthorOrSource(e.target.value)}
                placeholder="e.g. William Shakespeare / Class Handout"
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-indigo-500"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="font-semibold text-slate-700">
              Pasted Extracts / Key Quotes / Case Study Facts
            </span>
            <textarea
              rows={4}
              value={pastedExtracts}
              onChange={(e) => setPastedExtracts(e.target.value)}
              placeholder="Paste short classroom extracts, key statistics, or revision quotes..."
              className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-xs outline-none focus:border-indigo-500"
            />
          </label>

          <button
            type="submit"
            disabled={!title.trim()}
            className="w-full rounded-xl bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700 disabled:opacity-40"
          >
            Save Reference Material
          </button>

          {savedMsg && (
            <p className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              <span>{savedMsg}</span>
            </p>
          )}
        </form>

        {/* Right: Reference Library Browser */}
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-bold text-slate-900">
              <BookOpen className="h-3.5 w-3.5 text-sky-600" />
              <span>
                Library ({filteredCustom.length} Custom • {filteredBuiltIn.length}{" "}
                Built-in)
              </span>
            </span>
            <select
              value={filterSubject}
              onChange={(e) => setFilterSubject(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 outline-none"
            >
              <option value="ALL">All Subjects</option>
              {ALL_SUBJECT_SYLLABI.map((s) => (
                <option key={s.subject.slug} value={s.subject.slug}>
                  {s.subject.short_name}
                </option>
              ))}
            </select>
          </div>

          <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
            {filteredCustom.map((item) => (
              <div
                key={item.id}
                className="space-y-1 rounded-lg border border-indigo-200 bg-white p-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-indigo-800">
                        Custom • {item.material_type.replace("_", " ")}
                      </span>
                      <span className="font-bold text-slate-900">
                        {item.title}
                      </span>
                    </div>
                    {item.author_or_source && (
                      <p className="text-[11px] text-slate-500">
                        {item.author_or_source}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteCustom(item.id)}
                    className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    aria-label="Delete reference material"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                {item.pasted_extracts && (
                  <p className="line-clamp-3 rounded bg-slate-50 p-1.5 text-[11px] text-slate-600">
                    {item.pasted_extracts}
                  </p>
                )}
              </div>
            ))}

            {filteredBuiltIn.map((item) => (
              <div
                key={item.id}
                className="rounded-lg border border-slate-200 bg-white p-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="font-bold text-slate-900">{item.title}</span>
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-600">
                    {item.subjectName} • Y{item.yearGroup}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500">
                  {item.topicTitle}
                  {item.authorOrSource ? ` — ${item.authorOrSource}` : ""}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

"use client";

import { useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  FileText,
  MapPin,
  RotateCcw,
  Sparkles,
  XCircle,
} from "lucide-react";
import type { DemoTopic } from "@/lib/demo-data";
import { buildClozeFromRule, checkClozeAnswer } from "@/lib/learning/cloze";
import type { RubricMarkOutcome, UkCommandWord } from "@/lib/ai/claude-client";

interface Props {
  topic: DemoTopic;
  onLogPractice?: (correct: boolean, label: string) => void;
}

interface PinTarget {
  id: number;
  x: number;
  y: number;
  label: string;
  role: string;
}

const SCIENCE_CELL_PINS: PinTarget[] = [
  { id: 1, x: 155, y: 92, label: "Nucleus", role: "Contains DNA and controls cell activities" },
  { id: 2, x: 96, y: 122, label: "Mitochondria", role: "Site of aerobic respiration" },
  { id: 3, x: 222, y: 130, label: "Ribosomes", role: "Site of protein synthesis" },
  { id: 4, x: 266, y: 88, label: "Cell Membrane", role: "Controls substances entering and leaving" },
];

const GEOGRAPHY_RIVER_PINS: PinTarget[] = [
  { id: 1, x: 52, y: 42, label: "Source / V-Shaped Valley", role: "Steep upper course with vertical erosion" },
  { id: 2, x: 145, y: 92, label: "Meander", role: "Bend formed by lateral erosion & deposition" },
  { id: 3, x: 185, y: 132, label: "Oxbow Lake", role: "Cut-off meander loop left behind" },
  { id: 4, x: 268, y: 112, label: "Estuary / Mouth", role: "Wide tidal zone meeting the sea" },
];

const HISTORY_TIMELINE_EVENTS = [
  { id: "norman", year: 1066, title: "Norman Conquest & Battle of Hastings" },
  { id: "magna", year: 1215, title: "Magna Carta signed by King John" },
  { id: "plague", year: 1348, title: "The Black Death arrives in England" },
  { id: "tudor", year: 1534, title: "Act of Supremacy (English Reformation)" },
  { id: "industrial", year: 1760, title: "Beginning of the Industrial Revolution" },
];

export function MultiSubjectPractice({ topic, onLogPractice }: Props) {
  // Cloze deletion cards generated from topic principles
  const clozeCards = useMemo(
    () =>
      topic.key_principles
        .map((p) => {
          const cloze = buildClozeFromRule(p.rule);
          return cloze ? { principle: p, cloze } : null;
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x)),
    [topic.key_principles]
  );

  const [clozeInputs, setClozeInputs] = useState<Record<string, string>>({});
  const [clozeChecked, setClozeChecked] = useState<Record<string, boolean>>({});
  const [clozeHints, setClozeHints] = useState<Record<string, boolean>>({});

  // Pin & Label state (Science & Geography)
  const isPinSubject =
    topic.subject_slug === "ks3-science" ||
    topic.subject_slug === "ks3-geography";
  const pins =
    topic.subject_slug === "ks3-geography"
      ? GEOGRAPHY_RIVER_PINS
      : SCIENCE_CELL_PINS;
  const [selectedPinId, setSelectedPinId] = useState<number>(1);
  const [pinAssignments, setPinAssignments] = useState<Record<number, string>>({});
  const [pinsChecked, setPinsChecked] = useState(false);

  // History Chronological Timeline state
  const isHistory = topic.subject_slug === "ks3-history";
  const [timelineOrder, setTimelineOrder] = useState(() => [
    HISTORY_TIMELINE_EVENTS[2],
    HISTORY_TIMELINE_EVENTS[0],
    HISTORY_TIMELINE_EVENTS[4],
    HISTORY_TIMELINE_EVENTS[1],
    HISTORY_TIMELINE_EVENTS[3],
  ]);
  const [timelineChecked, setTimelineChecked] = useState(false);

  // Command-Word Short Written Answer (UK KS3/GCSE Rubric Practice)
  const writtenPrinciple = topic.key_principles[0] ?? null;
  const defaultCommandWord: UkCommandWord =
    topic.subject_slug === "ks3-history" || topic.subject_slug === "ks3-rpe"
      ? "Evaluate"
      : topic.subject_slug === "ks3-english"
        ? "Describe"
        : "Explain";
  const [writtenAnswer, setWrittenAnswer] = useState("");
  const [markingWritten, setMarkingWritten] = useState(false);
  const [rubricResult, setRubricResult] = useState<RubricMarkOutcome | null>(
    null
  );

  async function handleMarkWritten(e: React.FormEvent) {
    e.preventDefault();
    if (!writtenPrinciple || !writtenAnswer.trim() || markingWritten) return;
    setMarkingWritten(true);
    try {
      const res = await fetch("/api/ai/mark-rubric", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          command_word: defaultCommandWord,
          mark_value: 3,
          prompt: writtenPrinciple.title,
          mark_scheme_answer: writtenPrinciple.rule,
          student_response: writtenAnswer,
          topic_title: topic.title,
        }),
      });
      const data = await res.json();
      if (data?.result) {
        setRubricResult(data.result as RubricMarkOutcome);
        onLogPractice?.(
          Boolean(data.result.correct),
          `Written (${defaultCommandWord}): ${writtenPrinciple.slug}`
        );
      }
    } finally {
      setMarkingWritten(false);
    }
  }

  function moveTimeline(idx: number, dir: -1 | 1) {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= timelineOrder.length) return;
    const copy = [...timelineOrder];
    const [item] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, item);
    setTimelineOrder(copy);
    setTimelineChecked(false);
  }

  const timelineCorrect = timelineOrder.every(
    (ev, idx) => idx === 0 || timelineOrder[idx - 1].year <= ev.year
  );

  return (
    <div className="space-y-5">
      {/* 1. Cloze Deletion (Works across ALL subjects!) */}
      {clozeCards.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-600">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Cloze Active Recall (Fill the Key Term)</span>
          </div>
          {clozeCards.map(({ principle, cloze }) => {
            const val = clozeInputs[principle.slug] ?? "";
            const isChecked = clozeChecked[principle.slug] !== undefined;
            const isCorrect = Boolean(clozeChecked[principle.slug]);

            return (
              <div
                key={principle.slug}
                className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs"
              >
                <p className="font-bold text-slate-900">{principle.title}</p>
                <p className="leading-relaxed text-slate-700">
                  {cloze.before}
                  <span className="mx-1 inline-block rounded bg-indigo-100 px-2 py-0.5 font-mono font-bold text-indigo-800">
                    {isChecked ? cloze.answer : "________"}
                  </span>
                  {cloze.after}
                </p>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={val}
                    onChange={(e) =>
                      setClozeInputs((prev) => ({
                        ...prev,
                        [principle.slug]: e.target.value,
                      }))
                    }
                    placeholder="Type missing keyword..."
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-xs outline-none focus:border-indigo-500"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const ok = checkClozeAnswer(val, cloze.answer);
                      setClozeChecked((prev) => ({ ...prev, [principle.slug]: ok }));
                      onLogPractice?.(ok, `Cloze: ${principle.slug}`);
                    }}
                    className="rounded-lg bg-indigo-600 px-3 py-1.5 font-semibold text-white hover:bg-indigo-700"
                  >
                    Check
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setClozeHints((prev) => ({ ...prev, [principle.slug]: true }))
                    }
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Hint
                  </button>
                </div>

                {clozeHints[principle.slug] && !isChecked && (
                  <p className="font-mono text-[11px] text-amber-800">
                    Pattern: {cloze.hint}
                  </p>
                )}

                {isChecked && (
                  <p
                    className={`inline-flex items-center gap-1 font-semibold ${
                      isCorrect ? "text-emerald-700" : "text-rose-700"
                    }`}
                  >
                    {isCorrect ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" /> Spot on!
                      </>
                    ) : (
                      <>
                        <XCircle className="h-3.5 w-3.5" /> Key term was{" "}
                        <span className="font-mono">{cloze.answer}</span>
                      </>
                    )}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* 2. Interactive SVG Pin & Label (Science & Geography) */}
      {isPinSubject && (
        <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/40 p-4">
          <div className="flex items-center justify-between">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-800">
              <MapPin className="h-3.5 w-3.5" />
              <span>
                Interactive Pin &amp; Label (
                {topic.subject_slug === "ks3-geography"
                  ? "River Landforms"
                  : "Animal Cell"}
                )
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setPinAssignments({});
                setPinsChecked(false);
              }}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-slate-800"
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </button>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-3">
            <svg viewBox="0 0 320 175" className="mx-auto h-40 w-full max-w-sm">
              {topic.subject_slug === "ks3-geography" ? (
                <>
                  <rect width="320" height="175" rx="12" fill="#f0fdf4" />
                  {/* River path */}
                  <path
                    d="M 28 36 Q 88 42, 118 76 T 175 96 T 236 106 L 304 114"
                    fill="none"
                    stroke="#38bdf8"
                    strokeWidth="12"
                    strokeLinecap="round"
                  />
                  {/* Oxbow cut-off */}
                  <path
                    d="M 164 128 Q 186 148, 206 126"
                    fill="none"
                    stroke="#0ea5e9"
                    strokeWidth="7"
                    strokeLinecap="round"
                  />
                </>
              ) : (
                <>
                  <rect width="320" height="175" rx="12" fill="#f8fafc" />
                  <ellipse
                    cx="160"
                    cy="92"
                    rx="116"
                    ry="66"
                    fill="#eef2ff"
                    stroke="#4f46e5"
                    strokeWidth="3"
                  />
                  <circle
                    cx="155"
                    cy="92"
                    r="24"
                    fill="#c7d2fe"
                    stroke="#4338ca"
                    strokeWidth="2"
                  />
                  <ellipse cx="96" cy="122" rx="16" ry="8" fill="#fca5a5" stroke="#dc2626" />
                  <circle cx="222" cy="130" r="5" fill="#0ea5e9" />
                  <circle cx="212" cy="122" r="4" fill="#0ea5e9" />
                </>
              )}

              {pins.map((pin) => {
                const isSelected = selectedPinId === pin.id;
                const assigned = pinAssignments[pin.id];
                const isRight = assigned === pin.label;
                const fill = pinsChecked
                  ? isRight
                    ? "#10b981"
                    : "#f43f5e"
                  : isSelected
                    ? "#4f46e5"
                    : assigned
                      ? "#0ea5e9"
                      : "#334155";
                return (
                  <g
                    key={pin.id}
                    onClick={() => setSelectedPinId(pin.id)}
                    className="cursor-pointer"
                  >
                    <circle
                      cx={pin.x}
                      cy={pin.y}
                      r={isSelected ? 14 : 11}
                      fill={fill}
                      stroke="#ffffff"
                      strokeWidth="2"
                    />
                    <text
                      x={pin.x}
                      y={pin.y + 4}
                      textAnchor="middle"
                      fill="#ffffff"
                      fontSize="11"
                      fontWeight="800"
                    >
                      {pin.id}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="space-y-2 text-xs">
            <p className="font-semibold text-slate-700">
              Tap a numbered pin above, then choose its label for{" "}
              <span className="font-bold text-indigo-700">Pin #{selectedPinId}</span>:
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {pins.map((p) => {
                const chosen = pinAssignments[selectedPinId] === p.label;
                return (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => {
                      setPinAssignments((prev) => ({
                        ...prev,
                        [selectedPinId]: p.label,
                      }));
                      setPinsChecked(false);
                    }}
                    className={`rounded-lg border px-2.5 py-1.5 text-left font-semibold transition ${
                      chosen
                        ? "border-indigo-600 bg-indigo-600 text-white"
                        : "border-slate-200 bg-white text-slate-700 hover:border-indigo-300"
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() => {
                  setPinsChecked(true);
                  const allOk = pins.every((p) => pinAssignments[p.id] === p.label);
                  onLogPractice?.(allOk, "Pin & Label");
                }}
                className="rounded-lg bg-emerald-600 px-3.5 py-1.5 font-semibold text-white hover:bg-emerald-700"
              >
                Check Pins
              </button>
              {pinsChecked && (
                <span className="font-semibold text-slate-700">
                  {pins.filter((p) => pinAssignments[p.id] === p.label).length} /{" "}
                  {pins.length} correct
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 3. Chronological Timeline Ordering (History) */}
      {isHistory && (
        <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/50 p-4 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold uppercase tracking-wider text-amber-900">
              Chronological Timeline Ordering (Earliest → Latest)
            </span>
          </div>
          <div className="space-y-1.5">
            {timelineOrder.map((ev, idx) => (
              <div
                key={ev.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2"
              >
                <div>
                  <span className="font-bold text-slate-900">{ev.title}</span>
                  {timelineChecked && (
                    <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-900">
                      {ev.year}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveTimeline(idx, -1)}
                    className="rounded border border-slate-200 p-1 text-slate-600 hover:bg-slate-50 disabled:opacity-30"
                    aria-label="Move up"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === timelineOrder.length - 1}
                    onClick={() => moveTimeline(idx, 1)}
                    className="rounded border border-slate-200 p-1 text-slate-600 hover:bg-slate-50 disabled:opacity-30"
                    aria-label="Move down"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                setTimelineChecked(true);
                onLogPractice?.(timelineCorrect, "History Timeline");
              }}
              className="rounded-lg bg-amber-600 px-3.5 py-1.5 font-semibold text-white hover:bg-amber-700"
            >
              Check Chronology
            </button>
            {timelineChecked && (
              <span
                className={`font-bold ${
                  timelineCorrect ? "text-emerald-700" : "text-rose-700"
                }`}
              >
                {timelineCorrect
                  ? "Exact chronological order!"
                  : "Check the revealed years and reorder."}
              </span>
            )}
          </div>
        </div>
      )}
      {/* 4. Command-Word Short Written Answer (UK KS3/GCSE Rubric Marking) */}
      {writtenPrinciple && (
        <form
          onSubmit={handleMarkWritten}
          className="space-y-3 rounded-xl border border-violet-200 bg-violet-50/40 p-4 text-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-bold uppercase tracking-wider text-violet-800">
              <FileText className="h-3.5 w-3.5" />
              <span>Command-Word Short Answer</span>
            </span>
            <span className="rounded-full bg-violet-100 px-2.5 py-0.5 font-bold text-violet-900">
              {defaultCommandWord} • 3 marks
            </span>
          </div>

          <p className="text-sm font-semibold text-slate-900">
            {writtenPrinciple.title}
          </p>

          <textarea
            rows={3}
            value={writtenAnswer}
            onChange={(e) => setWrittenAnswer(e.target.value)}
            placeholder={`Write a concise ${defaultCommandWord.toLowerCase()} response (2–3 clear points)...`}
            className="w-full rounded-xl border border-slate-300 bg-white p-3 text-xs text-slate-800 outline-none focus:border-violet-500"
          />

          <div className="flex items-center justify-between gap-2">
            <button
              type="submit"
              disabled={!writtenAnswer.trim() || markingWritten}
              className="rounded-lg bg-violet-600 px-4 py-1.5 font-semibold text-white hover:bg-violet-700 disabled:opacity-40"
            >
              {markingWritten ? "Marking..." : "Mark Against Rubric"}
            </button>
            <span className="text-[11px] text-slate-500">
              Partial marks map honestly to FSRS (Good / Hard / Again)
            </span>
          </div>

          {rubricResult && (
            <div className="space-y-1.5 rounded-xl border border-slate-200 bg-white p-3">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900">
                  Awarded: {rubricResult.marks_awarded} / {rubricResult.max_marks} marks
                </span>
                <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-700">
                  FSRS: {rubricResult.fsrs_outcome} ({rubricResult.mode === "ai_sonnet" ? "Claude Sonnet" : "Rubric Keywords"})
                </span>
              </div>
              <p className="text-emerald-800">
                <strong>Strengths:</strong> {rubricResult.strengths}
              </p>
              <p className="text-amber-900">
                <strong>To boost your mark:</strong> {rubricResult.missing_points}
              </p>
              <p className="border-t border-slate-100 pt-1.5 text-slate-600">
                <strong>Model mark scheme:</strong> {writtenPrinciple.rule}
              </p>
            </div>
          )}
        </form>
      )}
    </div>
  );
}

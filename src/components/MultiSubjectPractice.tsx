"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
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
import {
  loadCustomPinDiagrams,
  loadCustomReferenceMaterials,
  type CustomPinDiagram,
  type CustomReferenceMaterial,
} from "@/lib/storage/parent-assets";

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

const SCIENCE_PLANT_PINS: PinTarget[] = [
  { id: 1, x: 162, y: 88, label: "Permanent Vacuole", role: "Contains cell sap and keeps the cell turgid" },
  { id: 2, x: 86, y: 66, label: "Chloroplast", role: "Contains chlorophyll for photosynthesis" },
  { id: 3, x: 242, y: 58, label: "Cell Wall", role: "Made of cellulose to strengthen and support the cell" },
  { id: 4, x: 96, y: 124, label: "Nucleus", role: "Contains genetic material (DNA)" },
];

const PHYSICS_CIRCUIT_PINS: PinTarget[] = [
  { id: 1, x: 160, y: 34, label: "Cell / Battery", role: "Provides potential difference (push) to the circuit" },
  { id: 2, x: 256, y: 92, label: "Ammeter (Series)", role: "Measures current in Amps (A)" },
  { id: 3, x: 160, y: 146, label: "Filament Lamp / Resistor", role: "Transfers electrical energy to light & thermal stores" },
  { id: 4, x: 64, y: 92, label: "Switch", role: "Opens or closes the circuit path" },
];

const GEOGRAPHY_RIVER_PINS: PinTarget[] = [
  { id: 1, x: 52, y: 42, label: "Source / V-Shaped Valley", role: "Steep upper course with vertical erosion" },
  { id: 2, x: 145, y: 92, label: "Meander", role: "Bend formed by lateral erosion & deposition" },
  { id: 3, x: 185, y: 132, label: "Oxbow Lake", role: "Cut-off meander loop left behind" },
  { id: 4, x: 268, y: 112, label: "Estuary / Mouth", role: "Wide tidal zone meeting the sea" },
];

const GEOGRAPHY_VOLCANO_PINS: PinTarget[] = [
  { id: 1, x: 160, y: 148, label: "Magma Chamber", role: "Underground reservoir of molten rock" },
  { id: 2, x: 160, y: 94, label: "Main Vent", role: "Central pipe carrying magma upward" },
  { id: 3, x: 160, y: 48, label: "Crater", role: "Bowl-shaped opening at the summit" },
  { id: 4, x: 224, y: 112, label: "Lava & Ash Layers", role: "Alternating layers forming a composite cone" },
];

interface TimelineEvent {
  id: string;
  year: number;
  title: string;
}

const HISTORY_TIMELINES_BY_TOPIC: Record<string, TimelineEvent[]> = {
  "y7-hist-skills-medieval-england": [
    { id: "hastings", year: 1066, title: "Battle of Hastings & Norman Conquest" },
    { id: "becket", year: 1170, title: "Murder of Archbishop Thomas Becket" },
    { id: "magna", year: 1215, title: "King John seals Magna Carta at Runnymede" },
    { id: "black-death", year: 1348, title: "The Black Death arrives in England" },
    { id: "peasants", year: 1381, title: "The Peasants' Revolt marches on London" },
  ],
  "y7-hist-tudors": [
    { id: "bosworth", year: 1485, title: "Battle of Bosworth — Henry VII becomes King" },
    { id: "supremacy", year: 1534, title: "Act of Supremacy (Henry VIII breaks with Rome)" },
    { id: "torre", year: 1539, title: "Dissolution of Torre Abbey & monasteries" },
    { id: "settlement", year: 1559, title: "Elizabeth I's Religious Settlement (Middle Way)" },
    { id: "armada", year: 1588, title: "Defeat of the Spanish Armada" },
  ],
  "y8-hist-stuarts-hanoverians": [
    { id: "gunpowder", year: 1605, title: "The Gunpowder Plot uncovered" },
    { id: "civil-war", year: 1642, title: "Outbreak of the English Civil War" },
    { id: "regicide", year: 1649, title: "Trial and execution of King Charles I" },
    { id: "brixham", year: 1688, title: "Glorious Revolution — William of Orange lands at Brixham" },
    { id: "union", year: 1707, title: "Act of Union joins England and Scotland" },
  ],
  "y8-hist-victorian-empire-slavery": [
    { id: "slave-trade-act", year: 1807, title: "Abolition of the British Slave Trade Act" },
    { id: "slavery-abolition", year: 1833, title: "Slavery Abolition Act & Factory Act" },
    { id: "victoria", year: 1837, title: "Queen Victoria ascends the throne" },
    { id: "chartists", year: 1848, title: "Peak of the Chartist mass petition for democracy" },
    { id: "morwellham", year: 1858, title: "Copper & industrial boom at Morwellham Quay" },
  ],
  "y8-hist-ww1": [
    { id: "outbreak", year: 1914, title: "Assassination of Franz Ferdinand & outbreak of WWI" },
    { id: "conscription", year: 1916, title: "Military Service Act & Battle of the Somme" },
    { id: "passchendaele", year: 1917, title: "US enters WWI & Battle of Passchendaele" },
    { id: "rationing", year: 1918, title: "UK food rationing & Representation of the People Act" },
    { id: "versailles", year: 1919, title: "Treaty of Versailles signed after Armistice" },
  ],
  "y9-hist-ww2-20th-century": [
    { id: "suffrage", year: 1918, title: "Women over 30 win the vote in Britain" },
    { id: "ww2-start", year: 1939, title: "Invasion of Poland — Second World War begins" },
    { id: "slapton-dday", year: 1944, title: "Slapton Sands rehearsals & D-Day Normandy Landings" },
    { id: "rosa-parks", year: 1955, title: "Montgomery Bus Boycott (Rosa Parks & Jo Ann Robinson)" },
    { id: "civil-rights-act", year: 1964, title: "US Civil Rights Act outlaws segregation" },
  ],
  "y9-hist-gcse-richard-and-john": [
    { id: "richard-crown", year: 1189, title: "Coronation of King Richard I" },
    { id: "acre", year: 1191, title: "Siege of Acre during the Third Crusade" },
    { id: "normandy-lost", year: 1204, title: "King John loses Normandy to Philip II of France" },
    { id: "interdict", year: 1208, title: "Pope Innocent III places England under Interdict" },
    { id: "magna-carta", year: 1215, title: "Baronial rebellion forces King John to seal Magna Carta" },
  ],
};

const DEFAULT_HISTORY_TIMELINE: TimelineEvent[] =
  HISTORY_TIMELINES_BY_TOPIC["y7-hist-skills-medieval-england"];

function buildShuffledTimeline(events: TimelineEvent[]): TimelineEvent[] {
  if (events.length < 5) return [...events].reverse();
  return [events[2], events[0], events[4], events[1], events[3]];
}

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

  // Pin & Label state (Science & Geography — adapts diagram to topic!)
  const isPinSubject =
    topic.subject_slug === "ks3-science" ||
    topic.subject_slug === "ks3-geography";
  const lowerTitle = topic.title.toLowerCase();
  const pinKind:
    | "animal_cell"
    | "plant_cell"
    | "circuit"
    | "river"
    | "volcano" =
    topic.subject_slug === "ks3-geography"
      ? lowerTitle.includes("tectonic") ||
        lowerTitle.includes("hazard") ||
        lowerTitle.includes("volcan") ||
        lowerTitle.includes("earth")
        ? "volcano"
        : "river"
      : lowerTitle.includes("electric") || lowerTitle.includes("circuit")
        ? "circuit"
        : lowerTitle.includes("plant") || lowerTitle.includes("photosynthesis")
          ? "plant_cell"
          : "animal_cell";

  const pins =
    pinKind === "river"
      ? GEOGRAPHY_RIVER_PINS
      : pinKind === "volcano"
        ? GEOGRAPHY_VOLCANO_PINS
        : pinKind === "circuit"
          ? PHYSICS_CIRCUIT_PINS
          : pinKind === "plant_cell"
            ? SCIENCE_PLANT_PINS
            : SCIENCE_CELL_PINS;

  const pinDiagramTitle =
    pinKind === "river"
      ? "River Landforms"
      : pinKind === "volcano"
        ? "Composite Volcano"
        : pinKind === "circuit"
          ? "Series Circuit"
          : pinKind === "plant_cell"
            ? "Plant Cell"
            : "Animal Cell";
  const [selectedPinId, setSelectedPinId] = useState<number>(1);
  const [pinAssignments, setPinAssignments] = useState<Record<number, string>>({});
  const [pinsChecked, setPinsChecked] = useState(false);

  // Parent-uploaded custom Pin & Label diagrams + Reference Materials
  const [customDiagrams, setCustomDiagrams] = useState<CustomPinDiagram[]>([]);
  const [activeCustomDiagramId, setActiveCustomDiagramId] = useState<string>("builtin");
  const [customRefs, setCustomRefs] = useState<CustomReferenceMaterial[]>([]);

  useEffect(() => {
    const allPins = loadCustomPinDiagrams().filter(
      (d) =>
        d.subject_slug === topic.subject_slug &&
        (d.topic_slug === "all" || d.topic_slug === topic.slug)
    );
    setCustomDiagrams(allPins);
    setActiveCustomDiagramId("builtin");
    setPinAssignments({});
    setPinsChecked(false);
    setSelectedPinId(1);

    const allRefs = loadCustomReferenceMaterials().filter(
      (r) =>
        r.subject_slug === topic.subject_slug &&
        (r.topic_slug === "all" || r.topic_slug === topic.slug)
    );
    setCustomRefs(allRefs);
  }, [topic.slug, topic.subject_slug]);

  const activeCustomDiagram =
    activeCustomDiagramId !== "builtin"
      ? customDiagrams.find((d) => d.id === activeCustomDiagramId) ?? null
      : null;

  const activePins: PinTarget[] = activeCustomDiagram
    ? activeCustomDiagram.pins.map((p) => ({
        id: p.id,
        x: p.xPct,
        y: p.yPct,
        label: p.label,
        role: p.role,
      }))
    : pins;

  // History Chronological Timeline state (topic-specific across all 7 TGGS topics!)
  const isHistory = topic.subject_slug === "ks3-history";
  const topicTimeline =
    HISTORY_TIMELINES_BY_TOPIC[topic.slug] ?? DEFAULT_HISTORY_TIMELINE;
  const [timelineOrder, setTimelineOrder] = useState<TimelineEvent[]>(() =>
    buildShuffledTimeline(topicTimeline)
  );
  const [timelineChecked, setTimelineChecked] = useState(false);

  useEffect(() => {
    setTimelineOrder(
      buildShuffledTimeline(
        HISTORY_TIMELINES_BY_TOPIC[topic.slug] ?? DEFAULT_HISTORY_TIMELINE
      )
    );
    setTimelineChecked(false);
  }, [topic.slug]);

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

      {/* 2. Interactive SVG Pin & Label (Science & Geography — Built-in + Parent Custom Uploads) */}
      {isPinSubject && (
        <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/40 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-800">
              <MapPin className="h-3.5 w-3.5" />
              <span>
                Interactive Pin &amp; Label (
                {activeCustomDiagram ? activeCustomDiagram.title : pinDiagramTitle})
              </span>
            </div>
            <div className="flex items-center gap-2">
              {customDiagrams.length > 0 && (
                <select
                  value={activeCustomDiagramId}
                  onChange={(e) => {
                    setActiveCustomDiagramId(e.target.value);
                    setPinAssignments({});
                    setPinsChecked(false);
                    setSelectedPinId(1);
                  }}
                  className="rounded-lg border border-emerald-200 bg-white px-2 py-1 text-[11px] font-semibold text-emerald-900 outline-none"
                >
                  <option value="builtin">Built-in: {pinDiagramTitle}</option>
                  {customDiagrams.map((d) => (
                    <option key={d.id} value={d.id}>
                      Parent Upload: {d.title}
                    </option>
                  ))}
                </select>
              )}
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
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-3">
            {activeCustomDiagram ? (
              <div className="relative mx-auto max-w-md overflow-hidden rounded-lg">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={activeCustomDiagram.image_data_url}
                  alt={activeCustomDiagram.title}
                  className="block max-h-56 w-full object-contain"
                />
                {activePins.map((pin) => {
                  const isSelected = selectedPinId === pin.id;
                  const assigned = pinAssignments[pin.id];
                  const isRight = assigned === pin.label;
                  const bg = pinsChecked
                    ? isRight
                      ? "bg-emerald-500"
                      : "bg-rose-500"
                    : isSelected
                      ? "bg-indigo-600 scale-110 ring-2 ring-indigo-300"
                      : assigned
                        ? "bg-sky-500"
                        : "bg-slate-700";
                  return (
                    <button
                      key={pin.id}
                      type="button"
                      onClick={() => setSelectedPinId(pin.id)}
                      style={{ left: `${pin.x}%`, top: `${pin.y}%` }}
                      className={`absolute flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white text-[11px] font-extrabold text-white shadow transition ${bg}`}
                    >
                      {pin.id}
                    </button>
                  );
                })}
              </div>
            ) : (
              <svg viewBox="0 0 320 175" className="mx-auto h-40 w-full max-w-sm">
                {pinKind === "river" ? (
                  <>
                    <rect width="320" height="175" rx="12" fill="#f0fdf4" />
                    <path
                      d="M 28 36 Q 88 42, 118 76 T 175 96 T 236 106 L 304 114"
                      fill="none"
                      stroke="#38bdf8"
                      strokeWidth="12"
                      strokeLinecap="round"
                    />
                    <path
                      d="M 164 128 Q 186 148, 206 126"
                      fill="none"
                      stroke="#0ea5e9"
                      strokeWidth="7"
                      strokeLinecap="round"
                    />
                  </>
                ) : pinKind === "volcano" ? (
                  <>
                    <rect width="320" height="175" rx="12" fill="#fff7ed" />
                    <polygon points="48,162 140,44 180,44 272,162" fill="#78350f" opacity="0.85" />
                    <ellipse cx="160" cy="150" rx="52" ry="18" fill="#ef4444" />
                    <rect x="151" y="46" width="18" height="104" fill="#f97316" />
                    <ellipse cx="160" cy="46" rx="22" ry="7" fill="#fb923c" />
                  </>
                ) : pinKind === "circuit" ? (
                  <>
                    <rect width="320" height="175" rx="12" fill="#f8fafc" />
                    <rect
                      x="64"
                      y="34"
                      width="192"
                      height="112"
                      rx="10"
                      fill="none"
                      stroke="#334155"
                      strokeWidth="3.5"
                    />
                    <rect x="138" y="22" width="44" height="24" rx="6" fill="#fef3c7" stroke="#d97706" strokeWidth="2" />
                    <circle cx="160" cy="146" r="18" fill="#e0e7ff" stroke="#4f46e5" strokeWidth="2" />
                  </>
                ) : pinKind === "plant_cell" ? (
                  <>
                    <rect width="320" height="175" rx="12" fill="#f0fdf4" />
                    <rect x="46" y="26" width="228" height="126" rx="22" fill="#dcfce7" stroke="#15803d" strokeWidth="5" />
                    <rect x="56" y="36" width="208" height="106" rx="16" fill="#ecfdf5" stroke="#22c55e" strokeWidth="2" />
                    <ellipse cx="162" cy="88" rx="58" ry="30" fill="#bae6fd" stroke="#0284c7" strokeWidth="2" />
                    <ellipse cx="86" cy="66" rx="14" ry="8" fill="#16a34a" />
                    <circle cx="96" cy="124" r="16" fill="#c7d2fe" stroke="#4338ca" strokeWidth="2" />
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
            )}
          </div>

          <div className="space-y-2 text-xs">
            <p className="font-semibold text-slate-700">
              Tap a numbered pin above, then choose its label for{" "}
              <span className="font-bold text-indigo-700">Pin #{selectedPinId}</span>:
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {activePins.map((p) => {
                const chosen = pinAssignments[selectedPinId] === p.label;
                return (
                  <button
                    key={`${p.id}-${p.label}`}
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
                  const allOk = activePins.every(
                    (p) => pinAssignments[p.id] === p.label
                  );
                  onLogPractice?.(allOk, "Pin & Label");
                }}
                className="rounded-lg bg-emerald-600 px-3.5 py-1.5 font-semibold text-white hover:bg-emerald-700"
              >
                Check Pins
              </button>
              {pinsChecked && (
                <span className="font-semibold text-slate-700">
                  {activePins.filter((p) => pinAssignments[p.id] === p.label).length} /{" "}
                  {activePins.length} correct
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
      {/* 3.5 Parent-Added Reference Materials & Extracts */}
      {customRefs.length > 0 && (
        <div className="space-y-2 rounded-xl border border-sky-200 bg-sky-50/50 p-4 text-xs">
          <div className="inline-flex items-center gap-1.5 font-bold uppercase tracking-wider text-sky-900">
            <BookOpen className="h-3.5 w-3.5" />
            <span>Study Reference Extracts ({customRefs.length})</span>
          </div>
          {customRefs.map((ref) => (
            <div
              key={ref.id}
              className="space-y-1 rounded-lg border border-sky-100 bg-white p-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-slate-900">{ref.title}</span>
                <span className="rounded bg-sky-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-sky-800">
                  {ref.material_type.replace("_", " ")}
                </span>
              </div>
              {ref.author_or_source && (
                <p className="text-[11px] text-slate-500">{ref.author_or_source}</p>
              )}
              {ref.pasted_extracts && (
                <p className="whitespace-pre-wrap rounded bg-slate-50 p-2 text-slate-700">
                  {ref.pasted_extracts}
                </p>
              )}
            </div>
          ))}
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

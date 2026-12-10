"use client";

import { useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  Crosshair,
  MapPin,
  Minus,
  Plus,
  Radar,
  RefreshCw,
  Trophy,
} from "lucide-react";
import type {
  ActivityType,
  ConfidenceLevel,
  GeneratedQuestion,
} from "@/lib/types";
import type { DemoTopic } from "@/lib/demo-data";
import {
  CARTESIAN_MISSIONS,
  createGridHuntAttemptQuestion,
  evaluateCartesianScan,
  evaluateOsGridScan,
  formatOsRef,
  OS_MISSIONS,
  TORBAY_OS_SYMBOLS,
  type CartesianMission,
  type GridHuntMode,
  type OsMapSymbol,
  type OsMission,
} from "@/lib/learning/grid-hunt";

interface Props {
  topics: DemoTopic[];
  onAttemptComplete: (payload: {
    topicId: string;
    question: GeneratedQuestion;
    activityType: ActivityType;
    answerGiven: string;
    correct: boolean;
    hintsUsed: number;
    confidence: ConfidenceLevel;
    timeTakenMs: number;
    misconceptionTag: string | null;
  }) => {
    modalityNote: string;
    hypercorrectionTriggered: boolean;
    prereqCredited: string[];
  };
  onPracticeTopic?: (topic: DemoTopic) => void;
}

const MODE_OPTIONS: Array<{ id: GridHuntMode; label: string; tag: string }> = [
  { id: "coordinates", label: "4-Quadrant Coords", tag: "Maths" },
  { id: "line_plotter", label: "Line Plotter (y=mx+c)", tag: "Maths" },
  { id: "transformations", label: "Reflect & Translate", tag: "Maths" },
  { id: "os_grid_4", label: "OS Map (4-Figure)", tag: "Geography" },
  { id: "os_grid_6", label: "OS Map (6-Figure)", tag: "Geography" },
];

const GRID_MIN = -5;
const GRID_MAX = 5;
const SVG_SIZE = 380;
const SVG_PAD = 34;

function toSvgX(x: number): number {
  const usable = SVG_SIZE - SVG_PAD * 2;
  return SVG_PAD + ((x - GRID_MIN) / (GRID_MAX - GRID_MIN)) * usable;
}

function toSvgY(y: number): number {
  const usable = SVG_SIZE - SVG_PAD * 2;
  return SVG_PAD + ((GRID_MAX - y) / (GRID_MAX - GRID_MIN)) * usable;
}

function symbolGlyph(icon: OsMapSymbol["icon"]): string {
  switch (icon) {
    case "lighthouse":
      return "🗼";
    case "church":
      return "⛪";
    case "campsite":
      return "⛺";
    case "viewpoint":
      return "🔭";
    case "pier":
      return "⚓";
    case "stack":
      return "🪨";
    case "centre":
      return "ℹ️";
  }
}

export function GridHuntView({
  topics,
  onAttemptComplete,
  onPracticeTopic,
}: Props) {
  const [mode, setMode] = useState<GridHuntMode>("coordinates");
  const [missionIdx, setMissionIdx] = useState(0);

  // Cartesian scanner state
  const [inputX, setInputX] = useState(0);
  const [inputY, setInputY] = useState(0);
  const [foundIds, setFoundIds] = useState<string[]>([]);
  const [scanLog, setScanLog] = useState<
    Array<{ x: number; y: number; hit: boolean; heat: string; message: string }>
  >([]);

  // OS Map scanner state
  const [osEastingSq, setOsEastingSq] = useState(92);
  const [osEastingTenth, setOsEastingTenth] = useState(5);
  const [osNorthingSq, setOsNorthingSq] = useState(64);
  const [osNorthingTenth, setOsNorthingTenth] = useState(5);
  const [osFoundIds, setOsFoundIds] = useState<string[]>([]);
  const [osScans, setOsScans] = useState<
    Array<{ ref: string; hit: boolean; message: string; e?: number; n?: number }>
  >([]);

  const [lastFeedback, setLastFeedback] = useState<string | null>(null);
  const [completedMissions, setCompletedMissions] = useState<
    Record<string, { shots: number; modalityNote: string }>
  >({});
  const startedAtRef = useRef<number>(Date.now());

  const isOsMode = mode === "os_grid_4" || mode === "os_grid_6";

  const cartesianMissions = useMemo(
    () => CARTESIAN_MISSIONS.filter((m) => m.mode === mode),
    [mode]
  );
  const osMissions = useMemo(
    () => OS_MISSIONS.filter((m) => m.mode === mode),
    [mode]
  );

  const activeCartesian: CartesianMission | undefined = !isOsMode
    ? cartesianMissions[missionIdx % Math.max(1, cartesianMissions.length)]
    : undefined;
  const activeOs: OsMission | undefined = isOsMode
    ? osMissions[missionIdx % Math.max(1, osMissions.length)]
    : undefined;

  const activeMission = activeCartesian ?? activeOs;
  const activeMissionId = activeMission?.id ?? "";
  const isCompleted = Boolean(completedMissions[activeMissionId]);

  const activeOsTarget: OsMapSymbol | undefined = activeOs
    ? activeOs.targets.find((t) => !osFoundIds.includes(t.id)) ?? activeOs.targets[0]
    : undefined;

  function resetMission(nextMode = mode, nextIdx = missionIdx) {
    setMode(nextMode);
    setMissionIdx(nextIdx);
    setInputX(0);
    setInputY(0);
    setFoundIds([]);
    setScanLog([]);
    setOsEastingSq(92);
    setOsEastingTenth(5);
    setOsNorthingSq(64);
    setOsNorthingTenth(5);
    setOsFoundIds([]);
    setOsScans([]);
    setLastFeedback(null);
    startedAtRef.current = Date.now();
  }

  function finishMission(
    mission: CartesianMission | OsMission,
    totalShots: number,
    targetCount: number,
    answerSummary: string
  ) {
    if (completedMissions[mission.id]) return;
    const { topicId, question } = createGridHuntAttemptQuestion(mission, topics);
    const wastedShots = Math.max(0, totalShots - targetCount);
    const fb = onAttemptComplete({
      topicId,
      question,
      activityType: "grid_hunt",
      answerGiven: answerSummary,
      correct: true,
      hintsUsed: wastedShots >= 3 ? 1 : 0,
      confidence: wastedShots === 0 ? "high" : "medium",
      timeTakenMs: Math.max(3000, Date.now() - startedAtRef.current),
      misconceptionTag: null,
    });
    setCompletedMissions((prev) => ({
      ...prev,
      [mission.id]: { shots: totalShots, modalityNote: fb.modalityNote },
    }));
  }

  function handleFireCartesian() {
    if (!activeCartesian || isCompleted) return;
    const foundSet = new Set(foundIds);
    const res = evaluateCartesianScan(inputX, inputY, activeCartesian.probes, foundSet);
    const nextLog = [
      {
        x: inputX,
        y: inputY,
        hit: res.hit,
        heat: res.heat,
        message: res.message,
      },
      ...scanLog,
    ];
    setScanLog(nextLog);
    setLastFeedback(res.message);

    if (res.hit && res.probeId) {
      const nextFound = [...foundIds, res.probeId];
      setFoundIds(nextFound);
      if (nextFound.length === activeCartesian.probes.length) {
        finishMission(
          activeCartesian,
          nextLog.length,
          activeCartesian.probes.length,
          activeCartesian.probes.map((p) => `(${p.x},${p.y})`).join(", ")
        );
      }
    }
  }

  function handleFireOs() {
    if (!activeOs || !activeOsTarget || isCompleted) return;
    const refStr =
      activeOs.mode === "os_grid_4"
        ? `${osEastingSq}${osNorthingSq}`
        : `${osEastingSq}${osEastingTenth}${osNorthingSq}${osNorthingTenth}`;
    const res = evaluateOsGridScan(refStr, activeOsTarget, activeOs.mode);
    const nextScans = [
      {
        ref: refStr,
        hit: res.hit,
        message: res.message,
        e: res.parsedEasting,
        n: res.parsedNorthing,
      },
      ...osScans,
    ];
    setOsScans(nextScans);
    setLastFeedback(res.message);

    if (res.hit && res.targetId) {
      const nextFound = [...osFoundIds, res.targetId];
      setOsFoundIds(nextFound);
      if (nextFound.length === activeOs.targets.length) {
        finishMission(
          activeOs,
          nextScans.length,
          activeOs.targets.length,
          activeOs.targets
            .map((t) => formatOsRef(t, activeOs.mode === "os_grid_4" ? 4 : 6))
            .join(", ")
        );
      }
    }
  }

  const matchedTopic = activeMission
    ? topics.find((t) => t.slug === activeMission.topicSlug)
    : undefined;

  const clearedCount = Object.keys(completedMissions).length;

  return (
    <div className="space-y-5">
      {/* Header & Mode Switcher */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
              <Radar className="h-3.5 w-3.5" />
              <span>Coordinate Battleships • Grid Hunt (Maths &amp; Geography)</span>
            </div>
            <h2 className="text-xl font-extrabold text-slate-900 dark:text-slate-100">
              Hunt Constellation Probes &amp; Coastal OS Map Landmarks
            </h2>
            <p className="max-w-2xl text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              Fire tactile coordinate scans to lock onto hidden probes across 4 quadrants,
              plot lines (<code className="font-mono">y = mx + c</code>), apply reflections
              &amp; translations, or read 4- and 6-figure Ordnance Survey grid references.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {clearedCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-100 px-3 py-1.5 text-xs font-bold text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300">
                <Trophy className="h-3.5 w-3.5" />
                {clearedCount} sector{clearedCount === 1 ? "" : "s"} cleared
              </span>
            )}
            <button
              type="button"
              onClick={() => resetMission(mode, missionIdx + 1)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-sky-600 dark:hover:bg-sky-500"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Next Mission
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-1.5 border-t border-slate-100 pt-3.5 dark:border-slate-800">
          {MODE_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => resetMission(opt.id, 0)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                mode === opt.id
                  ? "bg-sky-600 text-white shadow-2xs"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              }`}
            >
              <span>{opt.label}</span>
              <span
                className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                  mode === opt.id
                    ? "bg-white/20 text-white"
                    : "bg-white text-slate-500 dark:bg-slate-700 dark:text-slate-300"
                }`}
              >
                {opt.tag}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Main Grid + Controls Split */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* LEFT: Interactive SVG Grid / OS Map */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
          {activeCartesian && (
            <div>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                    {activeCartesian.title}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Found {foundIds.length} / {activeCartesian.probes.length} probes •{" "}
                    {scanLog.length} scan{scanLog.length === 1 ? "" : "s"} fired
                  </p>
                </div>
                {activeCartesian.lineEquation && (
                  <span className="rounded-xl bg-sky-100 px-3 py-1 font-mono text-sm font-black text-sky-900 dark:bg-sky-500/20 dark:text-sky-200">
                    {activeCartesian.lineEquation.display}
                  </span>
                )}
              </div>

              {/* SVG Starlight Cartesian Radar */}
              <div className="flex justify-center">
                <svg
                  viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
                  className="w-full max-w-[420px] rounded-2xl border border-slate-800 bg-slate-950 shadow-inner"
                  role="img"
                  aria-label="Coordinate Radar Grid"
                >
                  {/* Grid lines */}
                  {Array.from({ length: GRID_MAX - GRID_MIN + 1 }, (_, i) => {
                    const v = GRID_MIN + i;
                    const px = toSvgX(v);
                    const py = toSvgY(v);
                    const isAxis = v === 0;
                    return (
                      <g key={v}>
                        <line
                          x1={px}
                          y1={SVG_PAD}
                          x2={px}
                          y2={SVG_SIZE - SVG_PAD}
                          stroke={isAxis ? "#38bdf8" : "#1e293b"}
                          strokeWidth={isAxis ? 2 : 1}
                        />
                        <line
                          x1={SVG_PAD}
                          y1={py}
                          x2={SVG_SIZE - SVG_PAD}
                          y2={py}
                          stroke={isAxis ? "#38bdf8" : "#1e293b"}
                          strokeWidth={isAxis ? 2 : 1}
                        />
                        {v !== 0 && (
                          <>
                            <text
                              x={px}
                              y={toSvgY(0) + 14}
                              textAnchor="middle"
                              className="fill-slate-400 text-[9px] font-bold"
                            >
                              {v}
                            </text>
                            <text
                              x={toSvgX(0) - 9}
                              y={py + 3}
                              textAnchor="end"
                              className="fill-slate-400 text-[9px] font-bold"
                            >
                              {v}
                            </text>
                          </>
                        )}
                      </g>
                    );
                  })}

                  {/* Axis labels */}
                  <text
                    x={SVG_SIZE - 14}
                    y={toSvgY(0) + 4}
                    className="fill-sky-400 text-[11px] font-black"
                  >
                    x
                  </text>
                  <text
                    x={toSvgX(0) + 6}
                    y={18}
                    className="fill-sky-400 text-[11px] font-black"
                  >
                    y
                  </text>

                  {/* Line Plotter vertical radar beams for target x-values */}
                  {activeCartesian.mode === "line_plotter" &&
                    activeCartesian.probes.map((p) => (
                      <line
                        key={`beam-${p.id}`}
                        x1={toSvgX(p.x)}
                        y1={SVG_PAD}
                        x2={toSvgX(p.x)}
                        y2={SVG_SIZE - SVG_PAD}
                        stroke={foundIds.includes(p.id) ? "#34d399" : "#f59e0b"}
                        strokeWidth={1.5}
                        strokeDasharray="4 4"
                        opacity={0.55}
                      />
                    ))}

                  {/* Draw glowing line once >= 2 probes are locked in line_plotter */}
                  {activeCartesian.lineEquation && foundIds.length >= 2 && (
                    <line
                      x1={toSvgX(-5)}
                      y1={toSvgY(
                        activeCartesian.lineEquation.m * -5 +
                          activeCartesian.lineEquation.c
                      )}
                      x2={toSvgX(5)}
                      y2={toSvgY(
                        activeCartesian.lineEquation.m * 5 +
                          activeCartesian.lineEquation.c
                      )}
                      stroke="#34d399"
                      strokeWidth={2.5}
                      opacity={0.85}
                    />
                  )}

                  {/* Transformations: visible decoy beacons & mirror lines */}
                  {activeCartesian.mode === "transformations" &&
                    activeCartesian.probes.map((p) => {
                      const isFound = foundIds.includes(p.id);
                      return (
                        <g key={`trans-${p.id}`}>
                          {p.mirrorLine === "y=x" && (
                            <line
                              x1={toSvgX(-5)}
                              y1={toSvgY(-5)}
                              x2={toSvgX(5)}
                              y2={toSvgY(5)}
                              stroke="#c084fc"
                              strokeWidth={1.5}
                              strokeDasharray="5 4"
                            />
                          )}
                          {p.mirrorLine === "x=1" && (
                            <line
                              x1={toSvgX(1)}
                              y1={SVG_PAD}
                              x2={toSvgX(1)}
                              y2={SVG_SIZE - SVG_PAD}
                              stroke="#c084fc"
                              strokeWidth={1.5}
                              strokeDasharray="5 4"
                            />
                          )}
                          {p.sourcePoint && (
                            <>
                              <circle
                                cx={toSvgX(p.sourcePoint.x)}
                                cy={toSvgY(p.sourcePoint.y)}
                                r={6}
                                fill="#f59e0b"
                                stroke="#fef3c7"
                                strokeWidth={1.5}
                              />
                              <text
                                x={toSvgX(p.sourcePoint.x) + 8}
                                y={toSvgY(p.sourcePoint.y) - 6}
                                className="fill-amber-300 text-[9px] font-bold"
                              >
                                ({p.sourcePoint.x},{p.sourcePoint.y})
                              </text>
                              {isFound && (
                                <line
                                  x1={toSvgX(p.sourcePoint.x)}
                                  y1={toSvgY(p.sourcePoint.y)}
                                  x2={toSvgX(p.x)}
                                  y2={toSvgY(p.y)}
                                  stroke="#34d399"
                                  strokeWidth={1.8}
                                  strokeDasharray="3 3"
                                />
                              )}
                            </>
                          )}
                        </g>
                      );
                    })}

                  {/* Previous missed scans */}
                  {scanLog
                    .filter((s) => !s.hit)
                    .map((s, idx) => (
                      <g key={`miss-${idx}`}>
                        <circle
                          cx={toSvgX(s.x)}
                          cy={toSvgY(s.y)}
                          r={s.heat === "hot" ? 8 : 5}
                          fill="none"
                          stroke={
                            s.heat === "hot"
                              ? "#fb7185"
                              : s.heat === "warm"
                                ? "#fbbf24"
                                : "#64748b"
                          }
                          strokeWidth={1.8}
                        />
                        <circle
                          cx={toSvgX(s.x)}
                          cy={toSvgY(s.y)}
                          r={2.5}
                          fill={s.heat === "hot" ? "#fb7185" : "#94a3b8"}
                        />
                      </g>
                    ))}

                  {/* Locked Probes */}
                  {activeCartesian.probes
                    .filter((p) => foundIds.includes(p.id))
                    .map((p) => (
                      <g key={`hit-${p.id}`}>
                        <circle
                          cx={toSvgX(p.x)}
                          cy={toSvgY(p.y)}
                          r={11}
                          fill="#10b981"
                          opacity={0.28}
                        />
                        <circle
                          cx={toSvgX(p.x)}
                          cy={toSvgY(p.y)}
                          r={6}
                          fill="#34d399"
                          stroke="#ffffff"
                          strokeWidth={2}
                        />
                        <text
                          x={toSvgX(p.x) + 9}
                          y={toSvgY(p.y) + 4}
                          className="fill-emerald-300 text-[9px] font-black"
                        >
                          ({p.x},{p.y})
                        </text>
                      </g>
                    ))}

                  {/* Subtle targeting crosshair at selected (inputX, inputY) */}
                  {!isCompleted && (
                    <g opacity={0.85}>
                      <circle
                        cx={toSvgX(inputX)}
                        cy={toSvgY(inputY)}
                        r={9}
                        fill="none"
                        stroke="#38bdf8"
                        strokeWidth={1.5}
                        strokeDasharray="3 2"
                      />
                      <line
                        x1={toSvgX(inputX) - 13}
                        y1={toSvgY(inputY)}
                        x2={toSvgX(inputX) + 13}
                        y2={toSvgY(inputY)}
                        stroke="#38bdf8"
                        strokeWidth={1}
                      />
                      <line
                        x1={toSvgX(inputX)}
                        y1={toSvgY(inputY) - 13}
                        x2={toSvgX(inputX)}
                        y2={toSvgY(inputY) + 13}
                        stroke="#38bdf8"
                        strokeWidth={1}
                      />
                    </g>
                  )}
                </svg>
              </div>
            </div>
          )}

          {/* GEOGRAPHY ORDNANCE SURVEY SVG MAP */}
          {activeOs && (
            <div>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                    {activeOs.title}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Located {osFoundIds.length} / {activeOs.targets.length} landmarks •
                    Eastings along bottom, Northings up side
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-xl bg-teal-100 px-2.5 py-1 text-xs font-bold text-teal-900 dark:bg-teal-500/20 dark:text-teal-200">
                  <Compass className="h-3.5 w-3.5" />
                  Torbay Coast OS
                </span>
              </div>

              <div className="flex justify-center">
                <svg
                  viewBox="0 0 380 380"
                  className="w-full max-w-[420px] rounded-2xl border border-teal-300 bg-[#e6f3d8] shadow-inner dark:border-teal-700"
                  role="img"
                  aria-label="Torbay Ordnance Survey Map"
                >
                  {/* Map backdrop: land + Torbay sea + coastline + roads */}
                  <rect x="44" y="24" width="310" height="310" fill="#e8f3dc" />
                  {/* Coastal sea on SE side */}
                  <path
                    d="M 225 334 Q 255 275 280 245 Q 315 215 354 195 L 354 334 Z"
                    fill="#bae6fd"
                  />
                  {/* Sandy cove */}
                  <path
                    d="M 220 334 Q 252 272 280 245 Q 312 215 354 192"
                    fill="none"
                    stroke="#f59e0b"
                    strokeWidth="4"
                  />
                  {/* Woodland patch */}
                  <ellipse cx="122" cy="115" rx="46" ry="34" fill="#bbf7d0" opacity="0.85" />
                  {/* Coastal road */}
                  <path
                    d="M 44 265 Q 130 245 190 190 Q 240 140 354 125"
                    fill="none"
                    stroke="#ef4444"
                    strokeWidth="2.2"
                    strokeDasharray="6 3"
                    opacity="0.7"
                  />

                  {/* Subtle 10th gridlines for 6-figure mode */}
                  {activeOs.mode === "os_grid_6" &&
                    Array.from({ length: 50 }, (_, i) => {
                      const pos = 44 + (i / 50) * 310;
                      const isHalf = i % 5 === 0 && i % 10 !== 0;
                      if (i % 10 === 0) return null;
                      return (
                        <g key={`sub-${i}`}>
                          <line
                            x1={pos}
                            y1={24}
                            x2={pos}
                            y2={334}
                            stroke="#0284c7"
                            strokeWidth={isHalf ? 0.6 : 0.25}
                            opacity={isHalf ? 0.45 : 0.25}
                          />
                          <line
                            x1={44}
                            y1={24 + (i / 50) * 310}
                            x2={354}
                            y2={24 + (i / 50) * 310}
                            stroke="#0284c7"
                            strokeWidth={isHalf ? 0.6 : 0.25}
                            opacity={isHalf ? 0.45 : 0.25}
                          />
                        </g>
                      );
                    })}

                  {/* Main OS Grid Lines (Eastings 90..95, Northings 62..67) */}
                  {Array.from({ length: 6 }, (_, i) => {
                    const x = 44 + i * 62;
                    const y = 334 - i * 62;
                    const eastingVal = activeOs.eastingStart + i;
                    const northingVal = activeOs.northingStart + i;
                    return (
                      <g key={`os-line-${i}`}>
                        <line
                          x1={x}
                          y1={24}
                          x2={x}
                          y2={334}
                          stroke="#0369a1"
                          strokeWidth={1.3}
                          opacity={0.75}
                        />
                        <line
                          x1={44}
                          y1={y}
                          x2={354}
                          y2={y}
                          stroke="#0369a1"
                          strokeWidth={1.3}
                          opacity={0.75}
                        />
                        <text
                          x={x}
                          y={352}
                          textAnchor="middle"
                          className="fill-sky-900 text-[11px] font-black"
                        >
                          {eastingVal}
                        </text>
                        <text
                          x={34}
                          y={y + 4}
                          textAnchor="end"
                          className="fill-emerald-900 text-[11px] font-black"
                        >
                          {northingVal}
                        </text>
                      </g>
                    );
                  })}

                  <text
                    x="199"
                    y="370"
                    textAnchor="middle"
                    className="fill-sky-800 text-[10px] font-extrabold uppercase tracking-wider"
                  >
                    Eastings → (Along the corridor)
                  </text>
                  <text
                    x="14"
                    y="180"
                    textAnchor="middle"
                    transform="rotate(-90 14 180)"
                    className="fill-emerald-800 text-[10px] font-extrabold uppercase tracking-wider"
                  >
                    Northings → (Up the stairs)
                  </text>

                  {/* Map Symbols */}
                  {TORBAY_OS_SYMBOLS.map((sym) => {
                    const cx =
                      44 +
                      (sym.eastingSquare -
                        activeOs.eastingStart +
                        sym.eastingTenth / 10) *
                        62;
                    const cy =
                      334 -
                      (sym.northingSquare -
                        activeOs.northingStart +
                        sym.northingTenth / 10) *
                        62;
                    const isCurrentTarget = activeOsTarget?.id === sym.id && !isCompleted;
                    const isFound = osFoundIds.includes(sym.id);
                    return (
                      <g key={sym.id}>
                        {isCurrentTarget && (
                          <circle
                            cx={cx}
                            cy={cy}
                            r={15}
                            fill="#f59e0b"
                            opacity={0.28}
                            stroke="#d97706"
                            strokeWidth={1.5}
                            strokeDasharray="3 2"
                          />
                        )}
                        {isFound && (
                          <circle
                            cx={cx}
                            cy={cy}
                            r={13}
                            fill="#10b981"
                            opacity={0.3}
                            stroke="#059669"
                            strokeWidth={1.5}
                          />
                        )}
                        <circle
                          cx={cx}
                          cy={cy}
                          r={3.5}
                          fill={isFound ? "#059669" : "#0f172a"}
                        />
                        <text x={cx + 6} y={cy - 4} className="text-[12px]">
                          {symbolGlyph(sym.icon)}
                        </text>
                        <text
                          x={cx}
                          y={cy + 14}
                          textAnchor="middle"
                          className="fill-slate-900 text-[8px] font-bold"
                        >
                          {sym.name.split(" ")[0]}
                        </text>
                      </g>
                    );
                  })}

                  {/* Last OS scan marker */}
                  {osScans[0]?.e !== undefined && osScans[0]?.n !== undefined && (
                    <circle
                      cx={44 + (osScans[0].e - activeOs.eastingStart) * 62}
                      cy={334 - (osScans[0].n - activeOs.northingStart) * 62}
                      r={7}
                      fill="none"
                      stroke={osScans[0].hit ? "#059669" : "#e11d48"}
                      strokeWidth={2.2}
                    />
                  )}
                </svg>
              </div>
            </div>
          )}
        </div>

        {/* RIGHT: Mission Clues + Tactile Scanner Controls */}
        <div className="space-y-4 lg:col-span-5">
          {/* Mission Clues */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {isOsMode ? "Coastal Landmarks to Scan" : "Hidden Probe Signals"}
            </h3>

            {activeCartesian && (
              <div className="mt-2.5 space-y-2">
                {activeCartesian.probes.map((probe) => {
                  const found = foundIds.includes(probe.id);
                  return (
                    <div
                      key={probe.id}
                      className={`rounded-xl border p-2.5 text-xs ${
                        found
                          ? "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-950/30 dark:text-emerald-200"
                          : "border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200"
                      }`}
                    >
                      <div className="flex items-center justify-between font-bold">
                        <span>{probe.label}</span>
                        {found && (
                          <span className="inline-flex items-center gap-1 font-mono text-emerald-600 dark:text-emerald-400">
                            <CheckCircle2 className="h-3.5 w-3.5" />({probe.x}, {probe.y})
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] opacity-90">{probe.clue}</p>
                    </div>
                  );
                })}
              </div>
            )}

            {activeOs && (
              <div className="mt-2.5 space-y-2">
                {activeOs.targets.map((sym) => {
                  const found = osFoundIds.includes(sym.id);
                  const isActive = activeOsTarget?.id === sym.id && !isCompleted;
                  return (
                    <div
                      key={sym.id}
                      className={`rounded-xl border p-2.5 text-xs ${
                        found
                          ? "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-950/30 dark:text-emerald-200"
                          : isActive
                            ? "border-amber-300 bg-amber-50 text-amber-950 ring-1 ring-amber-300 dark:border-amber-500/40 dark:bg-amber-950/30 dark:text-amber-100"
                            : "border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300"
                      }`}
                    >
                      <div className="flex items-center justify-between font-bold">
                        <span>
                          {symbolGlyph(sym.icon)} {sym.name}
                        </span>
                        {found ? (
                          <span className="inline-flex items-center gap-1 font-mono text-emerald-600 dark:text-emerald-400">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {formatOsRef(
                              sym,
                              activeOs.mode === "os_grid_4" ? 4 : 6
                            )}
                          </span>
                        ) : isActive ? (
                          <span className="rounded bg-amber-200 px-1.5 py-0.5 text-[10px] font-bold text-amber-900 dark:bg-amber-500/30 dark:text-amber-100">
                            Active Target
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-0.5 text-[11px] opacity-90">
                        {activeOs.mode === "os_grid_4" ? sym.clue4 : sym.clue6}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Tactile Scanner Console */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            {!isOsMode && activeCartesian && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Targeting Coordinates
                  </span>
                  <span className="rounded-xl bg-slate-900 px-3 py-1 font-mono text-base font-black text-sky-300 dark:bg-slate-800">
                    ({inputX}, {inputY})
                  </span>
                </div>

                {/* Big iPad-friendly X & Y steppers */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-2.5 dark:border-sky-500/30 dark:bg-sky-950/30">
                    <div className="text-center text-[11px] font-bold text-sky-800 dark:text-sky-300">
                      x (left / right)
                    </div>
                    <div className="mt-1.5 flex items-center justify-between gap-1">
                      <button
                        type="button"
                        disabled={inputX <= GRID_MIN || isCompleted}
                        onClick={() => setInputX((v) => Math.max(GRID_MIN, v - 1))}
                        className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-slate-800 shadow-2xs hover:bg-sky-100 disabled:opacity-40 dark:bg-slate-800 dark:text-white"
                        aria-label="Decrease x"
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <span className="font-mono text-lg font-black text-slate-900 dark:text-white">
                        {inputX}
                      </span>
                      <button
                        type="button"
                        disabled={inputX >= GRID_MAX || isCompleted}
                        onClick={() => setInputX((v) => Math.min(GRID_MAX, v + 1))}
                        className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-slate-800 shadow-2xs hover:bg-sky-100 disabled:opacity-40 dark:bg-slate-800 dark:text-white"
                        aria-label="Increase x"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-2.5 dark:border-emerald-500/30 dark:bg-emerald-950/30">
                    <div className="text-center text-[11px] font-bold text-emerald-800 dark:text-emerald-300">
                      y (down / up)
                    </div>
                    <div className="mt-1.5 flex items-center justify-between gap-1">
                      <button
                        type="button"
                        disabled={inputY <= GRID_MIN || isCompleted}
                        onClick={() => setInputY((v) => Math.max(GRID_MIN, v - 1))}
                        className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-slate-800 shadow-2xs hover:bg-emerald-100 disabled:opacity-40 dark:bg-slate-800 dark:text-white"
                        aria-label="Decrease y"
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <span className="font-mono text-lg font-black text-slate-900 dark:text-white">
                        {inputY}
                      </span>
                      <button
                        type="button"
                        disabled={inputY >= GRID_MAX || isCompleted}
                        onClick={() => setInputY((v) => Math.min(GRID_MAX, v + 1))}
                        className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-slate-800 shadow-2xs hover:bg-emerald-100 disabled:opacity-40 dark:bg-slate-800 dark:text-white"
                        aria-label="Increase y"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isCompleted}
                  onClick={handleFireCartesian}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 py-3 text-sm font-extrabold text-white shadow-xs transition hover:bg-sky-700 active:scale-[0.99] disabled:opacity-40"
                >
                  <Crosshair className="h-4 w-4" />
                  Fire Scan at ({inputX}, {inputY})
                </button>
              </div>
            )}

            {/* OS GRID REFERENCE TACTILE BUILDER */}
            {isOsMode && activeOs && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    OS Grid Reference
                  </span>
                  <span className="rounded-xl bg-slate-900 px-3 py-1 font-mono text-base font-black tracking-widest text-white dark:bg-slate-800">
                    <span className="text-sky-300">
                      {osEastingSq}
                      {activeOs.mode === "os_grid_6" ? osEastingTenth : ""}
                    </span>{" "}
                    <span className="text-emerald-300">
                      {osNorthingSq}
                      {activeOs.mode === "os_grid_6" ? osNorthingTenth : ""}
                    </span>
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {/* Easting */}
                  <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-2.5 dark:border-sky-500/30 dark:bg-sky-950/30">
                    <div className="text-center text-[11px] font-bold text-sky-800 dark:text-sky-300">
                      Easting (along bottom)
                    </div>
                    <div className="mt-1.5 flex flex-wrap justify-center gap-1">
                      {[90, 91, 92, 93, 94].map((sq) => (
                        <button
                          key={sq}
                          type="button"
                          disabled={isCompleted}
                          onClick={() => setOsEastingSq(sq)}
                          className={`h-9 w-9 rounded-lg font-mono text-xs font-black transition ${
                            osEastingSq === sq
                              ? "bg-sky-600 text-white"
                              : "bg-white text-slate-700 hover:bg-sky-100 dark:bg-slate-800 dark:text-slate-200"
                          }`}
                        >
                          {sq}
                        </button>
                      ))}
                    </div>
                    {activeOs.mode === "os_grid_6" && (
                      <div className="mt-2 border-t border-sky-200/70 pt-2 dark:border-sky-500/20">
                        <div className="mb-1 text-center text-[10px] font-bold text-sky-700 dark:text-sky-300">
                          Easting Tenth (0–9)
                        </div>
                        <div className="grid grid-cols-5 gap-1">
                          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
                            <button
                              key={d}
                              type="button"
                              disabled={isCompleted}
                              onClick={() => setOsEastingTenth(d)}
                              className={`h-8 rounded-md font-mono text-xs font-bold ${
                                osEastingTenth === d
                                  ? "bg-sky-600 text-white"
                                  : "bg-white text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                              }`}
                            >
                              {d}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Northing */}
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-2.5 dark:border-emerald-500/30 dark:bg-emerald-950/30">
                    <div className="text-center text-[11px] font-bold text-emerald-800 dark:text-emerald-300">
                      Northing (up side)
                    </div>
                    <div className="mt-1.5 flex flex-wrap justify-center gap-1">
                      {[62, 63, 64, 65, 66].map((sq) => (
                        <button
                          key={sq}
                          type="button"
                          disabled={isCompleted}
                          onClick={() => setOsNorthingSq(sq)}
                          className={`h-9 w-9 rounded-lg font-mono text-xs font-black transition ${
                            osNorthingSq === sq
                              ? "bg-emerald-600 text-white"
                              : "bg-white text-slate-700 hover:bg-emerald-100 dark:bg-slate-800 dark:text-slate-200"
                          }`}
                        >
                          {sq}
                        </button>
                      ))}
                    </div>
                    {activeOs.mode === "os_grid_6" && (
                      <div className="mt-2 border-t border-emerald-200/70 pt-2 dark:border-emerald-500/20">
                        <div className="mb-1 text-center text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                          Northing Tenth (0–9)
                        </div>
                        <div className="grid grid-cols-5 gap-1">
                          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
                            <button
                              key={d}
                              type="button"
                              disabled={isCompleted}
                              onClick={() => setOsNorthingTenth(d)}
                              className={`h-8 rounded-md font-mono text-xs font-bold ${
                                osNorthingTenth === d
                                  ? "bg-emerald-600 text-white"
                                  : "bg-white text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                              }`}
                            >
                              {d}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isCompleted}
                  onClick={handleFireOs}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-3 text-sm font-extrabold text-white shadow-xs transition hover:bg-teal-700 active:scale-[0.99] disabled:opacity-40"
                >
                  <MapPin className="h-4 w-4" />
                  Scan Grid Ref{" "}
                  {activeOs.mode === "os_grid_4"
                    ? `${osEastingSq}${osNorthingSq}`
                    : `${osEastingSq}${osEastingTenth}${osNorthingSq}${osNorthingTenth}`}
                </button>
              </div>
            )}

            {/* Live Sonar Feedback */}
            {lastFeedback && (
              <div
                className={`mt-3 rounded-xl border p-3 text-xs font-semibold ${
                  isCompleted || lastFeedback.startsWith("Direct") || lastFeedback.startsWith("Locked") || lastFeedback.startsWith("Pinpoint")
                    ? "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-950/30 dark:text-emerald-200"
                    : "border-sky-200 bg-sky-50 text-sky-900 dark:border-sky-500/30 dark:bg-sky-950/30 dark:text-sky-200"
                }`}
              >
                {lastFeedback}
              </div>
            )}

            {/* Mission Complete Banner */}
            {isCompleted && activeMission && (
              <div className="mt-3 rounded-xl border border-emerald-300 bg-emerald-50 p-3.5 dark:border-emerald-500/40 dark:bg-emerald-950/40">
                <div className="flex items-center gap-1.5 text-sm font-extrabold text-emerald-800 dark:text-emerald-200">
                  <CheckCircle2 className="h-4 w-4" />
                  Sector Cleared in {completedMissions[activeMission.id].shots} scans!
                </div>
                <p className="mt-0.5 text-xs text-emerald-700 dark:text-emerald-300">
                  {completedMissions[activeMission.id].modalityNote}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => resetMission(mode, missionIdx + 1)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    Next Sector
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                  {matchedTopic && onPracticeTopic && (
                    <button
                      type="button"
                      onClick={() => onPracticeTopic(matchedTopic)}
                      className="inline-flex items-center gap-1 rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100 dark:bg-slate-800 dark:text-emerald-200"
                    >
                      Practice {matchedTopic.title.split(" ")[0]}
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  BookOpen,
  Lock,
  Palette,
  Play,
  Sparkles,
  Unlock,
  X,
} from "lucide-react";
import type { ReviewStateRecord } from "@/lib/types";
import type { DemoTopic } from "@/lib/demo-data";
import type { FlagRecord } from "@/lib/learning/escalation";
import type { SubjectSyllabus } from "@/lib/curriculum";
import {
  computeConstellationLayout,
  type ConstellationOrientation,
} from "@/lib/curriculum/constellation-layout";
import {
  CONSTELLATION_THEME_LIST,
  CONSTELLATION_THEMES,
  type ConstellationThemeId,
} from "@/lib/curriculum/themes";
import { RichMathText } from "./RichMathText";

export type StarVisualKind =
  | "strong"
  | "learning"
  | "fading"
  | "rescue"
  | "unverified"
  | "locked"
  | "flagged";

export interface TopicVisualInfo {
  label: string;
  badgeClass: string;
  retrievability: number;
  kind: StarVisualKind;
}

interface Props {
  syllabus: SubjectSyllabus;
  topics: DemoTopic[];
  selectedStrand: string;
  reviewStates: Record<string, ReviewStateRecord>;
  openFlags: FlagRecord[];
  themeId: ConstellationThemeId;
  onChangeTheme: (id: ConstellationThemeId) => void;
  getTopicVisualState: (topic: DemoTopic) => TopicVisualInfo;
  onUnlockInClass: (topicId: string) => void;
  onTestOutPass: (topic: DemoTopic) => void;
  onOpenRecap: (topic: DemoTopic) => void;
  onStartPractice: (topic: DemoTopic) => void;
  onResolveFlagSelfRetry: (flag: FlagRecord) => void;
}

const STAR_FILL_BY_KIND: Record<StarVisualKind, string> = {
  strong: "#10b981",
  learning: "#0ea5e9",
  fading: "#f59e0b",
  rescue: "#f43f5e",
  flagged: "#a855f7",
  unverified: "#cbd5e1",
  locked: "#94a3b8",
};

function bezierEdge(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  orientation: ConstellationOrientation
): string {
  if (orientation === "horizontal") {
    const dx = Math.abs(x2 - x1);
    const offset = Math.max(36, dx * 0.48);
    return `M ${x1} ${y1} C ${x1 + offset} ${y1}, ${x2 - offset} ${y2}, ${x2} ${y2}`;
  }
  const dy = Math.abs(y2 - y1);
  const offset = Math.max(32, dy * 0.48);
  return `M ${x1} ${y1} C ${x1} ${y1 + offset}, ${x2} ${y2 - offset}, ${x2} ${y2}`;
}

export function ConstellationMap({
  syllabus,
  topics,
  selectedStrand,
  reviewStates,
  openFlags,
  themeId,
  onChangeTheme,
  getTopicVisualState,
  onUnlockInClass,
  onTestOutPass,
  onOpenRecap,
  onStartPractice,
  onResolveFlagSelfRetry,
}: Props) {
  const [orientationOverride, setOrientationOverride] =
    useState<ConstellationOrientation | null>(null);
  const [isMobileViewport, setIsMobileViewport] = useState(false);
  const [selectedTopicId, setSelectedTopicId] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(max-width: 767px)");
    const update = () => setIsMobileViewport(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  // Start unobstructed when switching subjects so the full constellation shines
  useEffect(() => {
    setSelectedTopicId(null);
  }, [syllabus.subject.slug]);

  const orientation: ConstellationOrientation =
    orientationOverride ?? (isMobileViewport ? "vertical" : "horizontal");

  const theme = CONSTELLATION_THEMES[themeId];

  const layout = useMemo(
    () => computeConstellationLayout(topics, syllabus.subject.strands, orientation),
    [topics, syllabus.subject.strands, orientation]
  );

  const starById = useMemo(() => {
    const m = new Map<string, (typeof layout.stars)[number]>();
    for (const s of layout.stars) m.set(s.topic.id, s);
    return m;
  }, [layout.stars]);

  const dependentsMap = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const t of topics) {
      for (const preId of t.prerequisite_topic_ids) {
        const list = m.get(preId) ?? [];
        list.push(t.id);
        m.set(preId, list);
      }
    }
    return m;
  }, [topics]);

  const selectedTopic =
    (selectedTopicId ? starById.get(selectedTopicId)?.topic : null) ?? null;

  const prereqSet = useMemo(
    () => new Set(selectedTopic?.prerequisite_topic_ids ?? []),
    [selectedTopic]
  );
  const nextSet = useMemo(
    () =>
      new Set(selectedTopic ? dependentsMap.get(selectedTopic.id) ?? [] : []),
    [selectedTopic, dependentsMap]
  );
  const confusableSet = useMemo(
    () => new Set(selectedTopic?.confusable_topic_ids ?? []),
    [selectedTopic]
  );

  // Deterministic twinkling background stars scaled to the current canvas
  const bgStars = useMemo(() => {
    const count = orientation === "horizontal" ? 68 : 54;
    return Array.from({ length: count }, (_, i) => ({
      x: ((i * 197 + 41) % (layout.width - 28)) + 14,
      y: ((i * 137 + 53) % (layout.height - 64)) + 20,
      r: i % 5 === 0 ? 1.7 : i % 2 === 0 ? 1.15 : 0.85,
      delay: `${((i % 9) * 0.4).toFixed(1)}s`,
    }));
  }, [layout.width, layout.height, orientation]);

  const selectedVisual = selectedTopic
    ? getTopicVisualState(selectedTopic)
    : null;
  const selectedRs = selectedTopic
    ? reviewStates[selectedTopic.skill_id]
    : null;
  const selectedOpenFlag = selectedTopic
    ? openFlags.find((f) => f.skill_id === selectedTopic.skill_id) ?? null
    : null;

  return (
    <div className="space-y-4">
      {/* Compact Constellation Controls: Unlockable Themes + Orientation + State Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-xs shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 font-bold text-slate-500 dark:text-slate-400">
            <Palette className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
            Theme:
          </span>
          <div className="inline-flex rounded-xl bg-slate-100 p-0.5 dark:bg-slate-800">
            {CONSTELLATION_THEME_LIST.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => onChangeTheme(t.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  themeId === t.id
                    ? "bg-white text-indigo-700 shadow-2xs dark:bg-slate-700 dark:text-indigo-300"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                }`}
              >
                {t.name}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Orientation flip (auto-responsive, overridable) */}
          <div className="inline-flex rounded-xl bg-slate-100 p-0.5 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setOrientationOverride("horizontal")}
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                orientation === "horizontal"
                  ? "bg-white text-indigo-700 shadow-2xs dark:bg-slate-700 dark:text-indigo-300"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              <ArrowRight className="h-3 w-3" />
              Horizontal
            </button>
            <button
              type="button"
              onClick={() => setOrientationOverride("vertical")}
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                orientation === "vertical"
                  ? "bg-white text-indigo-700 shadow-2xs dark:bg-slate-700 dark:text-indigo-300"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              <ArrowDown className="h-3 w-3" />
              Vertical
            </button>
          </div>

          {selectedTopic && (
            <button
              type="button"
              onClick={() => setSelectedTopicId(null)}
              className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Clear focus
            </button>
          )}
        </div>
      </div>

      {/* Full-Width Starlight Constellation Canvas */}
      <div className="space-y-4">
        <div
          className="w-full overflow-hidden rounded-2xl border shadow-sm"
          style={{ borderColor: theme.bannerBorder }}
        >
          {/* Sky Header */}
          <div
            className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5 text-xs"
            style={{
              backgroundColor: theme.bannerBg,
              color: theme.bannerText,
              borderColor: theme.bannerBorder,
            }}
          >
            <div className="flex flex-wrap items-center gap-2 font-bold">
              <Sparkles className="h-3.5 w-3.5 text-amber-400" />
              <span>
                {syllabus.subject.name} Constellation ({topics.length} stars)
              </span>
              <span className="font-normal opacity-70">
                — Tap any star to inspect routes, recap &amp; practice
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 text-[11px] opacity-85">
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                Strong
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-sky-400" />
                Learning
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                Fading
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
                Rescue
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full border border-slate-400" />
                Y7 Unverified
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full border border-dashed border-slate-400" />
                Fog of War
              </span>
            </div>
          </div>

          {/* Scrollable / Responsive Full-Width SVG Sky */}
          <div
            className="w-full overflow-x-auto"
            style={{ backgroundColor: theme.bgGradientFrom }}
          >
            <svg
              viewBox={`0 0 ${layout.width} ${layout.height}`}
              className="block h-auto w-full select-none"
              style={{
                minWidth: orientation === "horizontal" ? "960px" : undefined,
              }}
              role="img"
              aria-label={`${syllabus.subject.name} interactive constellation skill tree`}
            >
              <defs>
                <linearGradient id={`sky-bg-${theme.id}`} x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor={theme.bgGradientFrom} />
                  <stop offset="50%" stopColor={theme.bgGradientVia} />
                  <stop offset="100%" stopColor={theme.bgGradientTo} />
                </linearGradient>

                <linearGradient
                  id={`fog-veil-${theme.id}`}
                  x1={orientation === "horizontal" ? "0" : "0"}
                  y1={orientation === "horizontal" ? "0" : "0"}
                  x2={orientation === "horizontal" ? "1" : "0"}
                  y2={orientation === "horizontal" ? "0" : "1"}
                >
                  <stop offset="0%" stopColor={theme.fogTint} stopOpacity="0.03" />
                  <stop
                    offset="100%"
                    stopColor={theme.fogTint}
                    stopOpacity={theme.fogOpacity}
                  />
                </linearGradient>

                <filter
                  id={`star-glow-${theme.id}`}
                  x="-50%"
                  y="-50%"
                  width="200%"
                  height="200%"
                >
                  <feGaussianBlur stdDeviation="3.4" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              {/* Sky Background */}
              <rect
                x="0"
                y="0"
                width={layout.width}
                height={layout.height}
                fill={`url(#sky-bg-${theme.id})`}
              />

              {/* Background Twinkling Stars */}
              {bgStars.map((st, idx) => (
                <circle
                  key={idx}
                  cx={st.x}
                  cy={st.y}
                  r={st.r}
                  fill={theme.starDotColor}
                  className="constellation-twinkle"
                  style={{ animationDelay: st.delay }}
                />
              ))}

              {/* Year Zones (7, 8, 9) */}
              {layout.zones.map((zone, zIdx) => (
                <g key={zone.year}>
                  <rect
                    x={zone.x}
                    y={zone.y}
                    width={zone.width}
                    height={zone.height}
                    rx="16"
                    fill={theme.zoneFills[zIdx]}
                    stroke={theme.zoneBorder}
                    strokeWidth="1"
                  />
                  {zone.year === 9 && (
                    <rect
                      x={zone.x}
                      y={zone.y}
                      width={zone.width}
                      height={zone.height}
                      rx="16"
                      fill={`url(#fog-veil-${theme.id})`}
                      pointerEvents="none"
                    />
                  )}
                  <text
                    x={zone.x + 16}
                    y={zone.y + 24}
                    fill={theme.zoneTitle}
                    fontSize="13"
                    fontWeight="800"
                    letterSpacing="0.08em"
                  >
                    {zone.title}
                  </text>
                  <text
                    x={zone.x + zone.width - 16}
                    y={zone.y + 24}
                    textAnchor="end"
                    fill={theme.zoneSub}
                    fontSize="12"
                    fontWeight="500"
                  >
                    {zone.subtitle}
                  </text>
                </g>
              ))}

              {/* Subtle Strand Constellation Guidelines (Horizontal Mode) */}
              {orientation === "horizontal" &&
                layout.strandBands.map((band) => {
                  const strandColor =
                    theme.strandColors[
                      band.strandIndex % theme.strandColors.length
                    ];
                  const dimmed =
                    selectedStrand !== "ALL" && selectedStrand !== band.strand;
                  return (
                    <g key={band.strand} opacity={dimmed ? 0.16 : 0.45}>
                      <line
                        x1="28"
                        y1={band.yCenter}
                        x2={layout.width - 28}
                        y2={band.yCenter}
                        stroke={strandColor}
                        strokeWidth="1"
                        strokeDasharray="2 7"
                      />
                    </g>
                  );
                })}

              {/* Prerequisite Constellation Beams */}
              {layout.stars.map((dstStar) =>
                dstStar.topic.prerequisite_topic_ids.map((preId) => {
                  const srcStar = starById.get(preId);
                  if (!srcStar) return null;

                  const d = bezierEdge(
                    srcStar.x,
                    srcStar.y,
                    dstStar.x,
                    dstStar.y,
                    orientation
                  );

                  const isInBeam =
                    selectedTopic && dstStar.topic.id === selectedTopic.id;
                  const isOutBeam =
                    selectedTopic && srcStar.topic.id === selectedTopic.id;
                  const isActiveBeam = Boolean(isInBeam || isOutBeam);

                  const strandMatches =
                    selectedStrand === "ALL" ||
                    dstStar.topic.strand === selectedStrand ||
                    srcStar.topic.strand === selectedStrand;

                  const strandColor =
                    theme.strandColors[
                      dstStar.strandIndex % theme.strandColors.length
                    ];

                  if (isActiveBeam) {
                    return (
                      <path
                        key={`${preId}->${dstStar.topic.id}`}
                        d={d}
                        fill="none"
                        stroke={isInBeam ? theme.prereqBeam : theme.nextBeam}
                        strokeWidth="3.2"
                        strokeLinecap="round"
                        opacity="0.95"
                        className="constellation-flow-beam"
                        filter={
                          theme.dark ? `url(#star-glow-${theme.id})` : undefined
                        }
                      />
                    );
                  }

                  const baseOpacity = selectedTopic
                    ? 0.1
                    : strandMatches
                      ? theme.dark
                        ? 0.42
                        : 0.48
                      : 0.08;

                  return (
                    <path
                      key={`${preId}->${dstStar.topic.id}`}
                      d={d}
                      fill="none"
                      stroke={strandColor}
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      opacity={baseOpacity}
                    />
                  );
                })
              )}

              {/* Confusable Contrast Arcs (shown cleanly when a star is selected) */}
              {selectedTopic &&
                selectedTopic.confusable_topic_ids.map((confId) => {
                  const srcStar = starById.get(selectedTopic.id);
                  const confStar = starById.get(confId);
                  if (!srcStar || !confStar) return null;
                  const d = bezierEdge(
                    srcStar.x,
                    srcStar.y,
                    confStar.x,
                    confStar.y,
                    orientation
                  );
                  return (
                    <path
                      key={`conf-${srcStar.topic.id}-${confId}`}
                      d={d}
                      fill="none"
                      stroke={theme.confusableBeam}
                      strokeWidth="2.2"
                      strokeDasharray="4 4"
                      opacity="0.85"
                    />
                  );
                })}

              {/* Interactive Topic Stars */}
              {layout.stars.map((star) => {
                const { topic, x, y, shortLabel, strandIndex } = star;
                const visual = getTopicVisualState(topic);
                const starFill = STAR_FILL_BY_KIND[visual.kind];
                const strandColor =
                  theme.strandColors[strandIndex % theme.strandColors.length];

                const isSelected = selectedTopic?.id === topic.id;
                const isPrereq = prereqSet.has(topic.id);
                const isNext = nextSet.has(topic.id);
                const isConfusable = confusableSet.has(topic.id);
                const strandMatches =
                  selectedStrand === "ALL" || topic.strand === selectedStrand;

                const dimmedBySelection =
                  selectedTopic !== null &&
                  !isSelected &&
                  !isPrereq &&
                  !isNext &&
                  !isConfusable;
                const dimmedByStrand = !strandMatches && !isSelected;

                const opacity = dimmedBySelection
                  ? 0.28
                  : dimmedByStrand
                    ? 0.24
                    : 1;

                const r =
                  visual.kind === "strong"
                    ? 14
                    : visual.kind === "locked"
                      ? 10.5
                      : 12;

                const labelW = Math.max(84, shortLabel.length * 7.5 + 18);

                return (
                  <g
                    key={topic.id}
                    opacity={opacity}
                    onClick={() =>
                      setSelectedTopicId((prev) =>
                        prev === topic.id ? null : topic.id
                      )
                    }
                    className="cursor-pointer transition-opacity duration-200"
                  >
                    {/* Generous invisible touch hit area (44px+ for iPad/phone) */}
                    <circle cx={x} cy={y} r="23" fill="transparent" />

                    {/* Focus / Relationship Orbit Ring */}
                    {isSelected && (
                      <circle
                        cx={x}
                        cy={y}
                        r="22"
                        fill="none"
                        stroke={theme.selectionRing}
                        strokeWidth="2.4"
                        strokeDasharray="4 3"
                      />
                    )}
                    {isPrereq && !isSelected && (
                      <circle
                        cx={x}
                        cy={y}
                        r="19"
                        fill="none"
                        stroke={theme.prereqBeam}
                        strokeWidth="2.2"
                      />
                    )}
                    {isNext && !isSelected && (
                      <circle
                        cx={x}
                        cy={y}
                        r="19"
                        fill="none"
                        stroke={theme.nextBeam}
                        strokeWidth="2.2"
                      />
                    )}
                    {isConfusable && !isSelected && (
                      <circle
                        cx={x}
                        cy={y}
                        r="19"
                        fill="none"
                        stroke={theme.confusableBeam}
                        strokeWidth="2"
                        strokeDasharray="3 3"
                      />
                    )}

                    {/* Rescue Pulsing Beacon */}
                    {visual.kind === "rescue" && (
                      <circle
                        cx={x}
                        cy={y}
                        r="14"
                        fill="#f43f5e"
                        className="constellation-rescue-ring"
                      />
                    )}

                    {/* Ambient Halo for Active Glowing Stars */}
                    {(visual.kind === "strong" ||
                      visual.kind === "rescue" ||
                      visual.kind === "fading" ||
                      visual.kind === "learning") && (
                      <circle
                        cx={x}
                        cy={y}
                        r={r + 7}
                        fill={starFill}
                        opacity={theme.dark ? 0.24 : 0.16}
                        filter={
                          theme.dark ? `url(#star-glow-${theme.id})` : undefined
                        }
                      />
                    )}

                    {/* Core Star Node */}
                    {visual.kind === "unverified" ? (
                      <>
                        <circle
                          cx={x}
                          cy={y}
                          r={r}
                          fill={theme.starCoreBg}
                          stroke={strandColor}
                          strokeWidth="2.3"
                        />
                        <circle cx={x} cy={y} r="3" fill={strandColor} />
                      </>
                    ) : visual.kind === "locked" ? (
                      <circle
                        cx={x}
                        cy={y}
                        r={r}
                        fill={theme.starCoreBg}
                        stroke={theme.mutedText}
                        strokeWidth="1.9"
                        strokeDasharray="3 3"
                      />
                    ) : (
                      <>
                        <circle
                          cx={x}
                          cy={y}
                          r={r}
                          fill={starFill}
                          stroke={theme.dark ? "#ffffff" : theme.starCoreBg}
                          strokeWidth="2"
                          filter={
                            theme.dark ? `url(#star-glow-${theme.id})` : undefined
                          }
                        />
                        {/* 4-point star flare inside Strong stars */}
                        {visual.kind === "strong" && (
                          <path
                            d={`M ${x} ${y - 6.5} L ${x + 1.8} ${y - 1.8} L ${x + 6.5} ${y} L ${x + 1.8} ${y + 1.8} L ${x} ${y + 6.5} L ${x - 1.8} ${y + 1.8} L ${x - 6.5} ${y} L ${x - 1.8} ${y - 1.8} Z`}
                            fill="#ffffff"
                          />
                        )}
                        {visual.kind === "rescue" && (
                          <text
                            x={x}
                            y={y + 4}
                            textAnchor="middle"
                            fill="#ffffff"
                            fontSize="11"
                            fontWeight="900"
                          >
                            !
                          </text>
                        )}
                      </>
                    )}

                    {/* Live Generator Indicator Spark */}
                    {topic.template_id && (
                      <circle
                        cx={x + r - 1}
                        cy={y - r + 1}
                        r="4"
                        fill="#10b981"
                        stroke={theme.dark ? "#070d1f" : "#ffffff"}
                        strokeWidth="1.5"
                      />
                    )}

                    {/* GCSE Start Pill */}
                    {topic.gcse_bridge && (
                      <g>
                        <rect
                          x={x - 22}
                          y={y - 32}
                          width="44"
                          height="15"
                          rx="7.5"
                          fill={theme.dark ? "#5b21b6" : "#ede9fe"}
                        />
                        <text
                          x={x}
                          y={y - 21.5}
                          textAnchor="middle"
                          fill={theme.dark ? "#ede9fe" : "#6d28d9"}
                          fontSize="9.5"
                          fontWeight="800"
                        >
                          GCSE
                        </text>
                      </g>
                    )}

                    {/* Crisp Label Pill */}
                    <rect
                      x={x - labelW / 2}
                      y={y + 17}
                      width={labelW}
                      height="22"
                      rx="7"
                      fill={theme.labelBg}
                    />
                    <text
                      x={x}
                      y={y + 32}
                      textAnchor="middle"
                      fill={theme.labelText}
                      fontSize="12.2"
                      fontWeight={isSelected ? "800" : "600"}
                    >
                      {shortLabel}
                    </text>
                  </g>
                );
              })}

              {/* Strand Constellation Legend along Bottom of Sky */}
              {orientation === "horizontal" &&
                (() => {
                  let lx = 24;
                  const ly = layout.height - 15;
                  return syllabus.subject.strands.map((strand, idx) => {
                    const col =
                      theme.strandColors[idx % theme.strandColors.length];
                    const itemX = lx;
                    lx += strand.length * 7.4 + 44;
                    return (
                      <g key={strand}>
                        <circle cx={itemX + 5} cy={ly - 4} r="4.5" fill={col} />
                        <text
                          x={itemX + 15}
                          y={ly}
                          fill={theme.mutedText}
                          fontSize="12"
                          fontWeight="600"
                        >
                          {strand}
                        </text>
                      </g>
                    );
                  });
                })()}
            </svg>
          </div>
        </div>

        {/* Sticky Floating Bottom Star Inspector (only shown when a star is tapped) */}
        {selectedTopic && selectedVisual && selectedRs && (
          <aside className="sticky bottom-3 z-20 mx-auto max-w-6xl rounded-2xl border border-indigo-200 bg-white/95 p-4 shadow-xl backdrop-blur dark:border-indigo-500/30 dark:bg-slate-900/95">
            <div className="grid gap-4 lg:grid-cols-12 lg:items-start">
              {/* Left: Title, Badges, Recap & Actions */}
              <div className="space-y-3 lg:col-span-7">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="font-semibold text-slate-500 dark:text-slate-400">
                        {selectedTopic.school_term}
                      </span>
                      <span className="rounded bg-indigo-50 px-1.5 py-0.5 font-semibold text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
                        {selectedTopic.strand}
                      </span>
                      {selectedTopic.gcse_bridge && (
                        <span className="rounded bg-violet-100 px-1.5 py-0.5 text-[10px] font-bold text-violet-800 dark:bg-violet-500/20 dark:text-violet-300">
                          GCSE Start
                        </span>
                      )}
                      {selectedTopic.template_id && (
                        <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300">
                          Live Generator
                        </span>
                      )}
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${selectedVisual.badgeClass}`}
                      >
                        {selectedVisual.label}
                      </span>
                    </div>
                    <h3 className="mt-1 text-base font-bold leading-snug text-slate-900 dark:text-slate-100">
                      {selectedTopic.title}
                    </h3>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedTopicId(null)}
                    aria-label="Close star inspector"
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 lg:hidden dark:text-slate-500 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <p className="rounded-xl border border-slate-100 bg-slate-50/90 p-3 text-xs leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-300">
                  <RichMathText text={selectedTopic.recap_markdown} />
                </p>

                {selectedTopic.reference_materials.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {selectedTopic.reference_materials.map((ref) => (
                      <span
                        key={ref.title}
                        className="rounded-lg bg-amber-50 px-2 py-1 text-[11px] font-medium text-amber-900 ring-1 ring-amber-200/80 dark:bg-amber-500/15 dark:text-amber-200 dark:ring-amber-500/30"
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

                {/* Primary Action Buttons */}
                <div className="flex flex-wrap items-center gap-2">
                  {selectedTopic.unlock_state === "locked" ? (
                    <>
                      <button
                        type="button"
                        onClick={() => onUnlockInClass(selectedTopic.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700"
                      >
                        <Unlock className="h-3.5 w-3.5" />
                        We did this in class
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenRecap(selectedTopic)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <Lock className="h-3.5 w-3.5" />
                        Preview Recap
                      </button>
                    </>
                  ) : selectedOpenFlag ? (
                    <button
                      type="button"
                      onClick={() => onResolveFlagSelfRetry(selectedOpenFlag)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-purple-600 px-3 py-2 text-xs font-semibold text-white hover:bg-purple-700"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      I think I get it now
                    </button>
                  ) : (
                    <>
                      {selectedTopic.template_id && (
                        <button
                          type="button"
                          onClick={() => onStartPractice(selectedTopic)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700"
                        >
                          <Play className="h-3.5 w-3.5" />
                          Practise Now
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onOpenRecap(selectedTopic)}
                        className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold ${
                          selectedTopic.template_id
                            ? "border border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                            : "bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-700 dark:hover:bg-slate-600"
                        }`}
                      >
                        <BookOpen className="h-3.5 w-3.5" />
                        Recap &amp; Flashcards
                      </button>
                      {selectedRs.stability < 10 && (
                        <button
                          type="button"
                          onClick={() => onTestOutPass(selectedTopic)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-500/25"
                        >
                          Test Out (12d)
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>

              {/* Right: FSRS Readout + Constellation Jump Links + Close */}
              <div className="space-y-3 border-t border-slate-100 pt-3 lg:col-span-5 lg:border-l lg:border-t-0 lg:pl-4 lg:pt-0 dark:border-slate-800">
                <div className="flex items-center justify-between gap-2">
                  <div className="grid flex-1 grid-cols-3 gap-2 text-center text-xs">
                    <div className="rounded-xl bg-slate-50 px-2 py-1.5 dark:bg-slate-800/80">
                      <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                        Recall R(t)
                      </div>
                      <div className="font-mono font-bold text-slate-900 dark:text-slate-100">
                        {Math.round(selectedVisual.retrievability * 100)}%
                      </div>
                    </div>
                    <div className="rounded-xl bg-slate-50 px-2 py-1.5 dark:bg-slate-800/80">
                      <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                        Stability
                      </div>
                      <div className="font-mono font-bold text-slate-900 dark:text-slate-100">
                        {selectedRs.stability.toFixed(1)}d
                      </div>
                    </div>
                    <div className="rounded-xl bg-slate-50 px-2 py-1.5 dark:bg-slate-800/80">
                      <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                        Cards / Skills
                      </div>
                      <div className="font-mono font-bold text-slate-900 dark:text-slate-100">
                        {selectedTopic.principles.length} / {selectedTopic.skills.length}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedTopicId(null)}
                    aria-label="Close star inspector"
                    className="hidden rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 lg:inline-flex dark:text-slate-500 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {/* Constellation Connections (Jump Pills) */}
                <div className="space-y-2 text-xs">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                      Prerequisites (Amber)
                    </span>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {selectedTopic.prerequisite_topic_ids.length === 0 ? (
                        <span className="text-[11px] text-slate-400 dark:text-slate-500">
                          Foundation star (no prerequisites)
                        </span>
                      ) : (
                        selectedTopic.prerequisite_topic_ids.map((pid) => {
                          const pre = starById.get(pid);
                          if (!pre) return null;
                          return (
                            <button
                              key={pid}
                              type="button"
                              onClick={() => setSelectedTopicId(pid)}
                              className="rounded-lg border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-900 hover:bg-amber-100 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-200 dark:hover:bg-amber-500/25"
                            >
                              ← {pre.shortLabel} (Y{pre.topic.year_group})
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>

                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                      Unlocks Next (Emerald)
                    </span>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {(dependentsMap.get(selectedTopic.id) ?? []).length === 0 ? (
                        <span className="text-[11px] text-slate-400 dark:text-slate-500">
                          KS3 Capstone / GCSE Horizon
                        </span>
                      ) : (
                        (dependentsMap.get(selectedTopic.id) ?? []).map((nid) => {
                          const next = starById.get(nid);
                          if (!next) return null;
                          return (
                            <button
                              key={nid}
                              type="button"
                              onClick={() => setSelectedTopicId(nid)}
                              className="rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-900 hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-200 dark:hover:bg-emerald-500/25"
                            >
                              {next.shortLabel} (Y{next.topic.year_group}) →
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>

                  {selectedTopic.confusable_topic_ids.length > 0 && (
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-fuchsia-700 dark:text-fuchsia-400">
                        Confusable Contrast (Magenta)
                      </span>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {selectedTopic.confusable_topic_ids.map((cid) => {
                          const conf = starById.get(cid);
                          if (!conf) return null;
                          return (
                            <button
                              key={cid}
                              type="button"
                              onClick={() => setSelectedTopicId(cid)}
                              className="rounded-lg border border-fuchsia-200 bg-fuchsia-50 px-2 py-0.5 text-[11px] font-semibold text-fuchsia-900 hover:bg-fuchsia-100 dark:border-fuchsia-500/30 dark:bg-fuchsia-500/15 dark:text-fuchsia-200 dark:hover:bg-fuchsia-500/25"
                            >
                              ⇄ {conf.shortLabel}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}

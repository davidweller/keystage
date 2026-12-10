"use client";

import { useMemo, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  LayoutGrid,
  Lightbulb,
  RotateCcw,
  Shuffle,
  Sparkles,
  Trophy,
  X,
  Zap,
} from "lucide-react";
import type {
  ActivityType,
  ConfidenceLevel,
  GeneratedQuestion,
} from "@/lib/types";
import type { DemoTopic } from "@/lib/demo-data";
import {
  buildConnectionsWall,
  createWallAttemptQuestion,
  evaluateWallGuess,
  type WallGroup,
  type WallRowColor,
  type WallSubjectFilter,
  type WallTile,
  type WallYearFilter,
} from "@/lib/learning/connections-wall";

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
  }) => void;
  onPrincipleAttempt?: (payload: {
    topic: DemoTopic;
    principleSlug: string;
    prompt: string;
    expectedAnswer: string;
    correct: boolean;
    confidence: ConfidenceLevel;
    timeTakenMs: number;
  }) => void;
  onPracticeTopic?: (topic: DemoTopic) => void;
}

const MAX_MISTAKES = 4;

const SUBJECT_OPTIONS: Array<{ id: WallSubjectFilter; label: string }> = [
  { id: "mixed", label: "Mixed (All 7)" },
  { id: "ks3-maths", label: "Maths" },
  { id: "ks3-science", label: "Science" },
  { id: "ks3-computing", label: "Computing" },
  { id: "ks3-english", label: "English" },
  { id: "ks3-history", label: "History" },
  { id: "ks3-geography", label: "Geography" },
  { id: "ks3-rpe", label: "RPE" },
];

const ROW_COLOR_CLASSES: Record<
  WallRowColor,
  {
    banner: string;
    badge: string;
    title: string;
    subtext: string;
    chip: string;
  }
> = {
  amber: {
    banner:
      "border-amber-300 bg-amber-50/95 dark:border-amber-500/40 dark:bg-amber-950/45",
    badge:
      "bg-amber-200/80 text-amber-950 dark:bg-amber-500/25 dark:text-amber-200",
    title: "text-amber-950 dark:text-amber-100",
    subtext: "text-amber-900/80 dark:text-amber-200/85",
    chip: "bg-white/80 text-amber-950 ring-amber-200 dark:bg-amber-950/70 dark:text-amber-100 dark:ring-amber-500/30",
  },
  emerald: {
    banner:
      "border-emerald-300 bg-emerald-50/95 dark:border-emerald-500/40 dark:bg-emerald-950/45",
    badge:
      "bg-emerald-200/80 text-emerald-950 dark:bg-emerald-500/25 dark:text-emerald-200",
    title: "text-emerald-950 dark:text-emerald-100",
    subtext: "text-emerald-900/80 dark:text-emerald-200/85",
    chip: "bg-white/80 text-emerald-950 ring-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-100 dark:ring-emerald-500/30",
  },
  sky: {
    banner:
      "border-sky-300 bg-sky-50/95 dark:border-sky-500/40 dark:bg-sky-950/45",
    badge: "bg-sky-200/80 text-sky-950 dark:bg-sky-500/25 dark:text-sky-200",
    title: "text-sky-950 dark:text-sky-100",
    subtext: "text-sky-900/80 dark:text-sky-200/85",
    chip: "bg-white/80 text-sky-950 ring-sky-200 dark:bg-sky-950/70 dark:text-sky-100 dark:ring-sky-500/30",
  },
  violet: {
    banner:
      "border-violet-300 bg-violet-50/95 dark:border-violet-500/40 dark:bg-violet-950/45",
    badge:
      "bg-violet-200/80 text-violet-950 dark:bg-violet-500/25 dark:text-violet-200",
    title: "text-violet-950 dark:text-violet-100",
    subtext: "text-violet-900/80 dark:text-violet-200/85",
    chip: "bg-white/80 text-violet-950 ring-violet-200 dark:bg-violet-950/70 dark:text-violet-100 dark:ring-violet-500/30",
  },
};

interface ResolvedRow {
  group: WallGroup;
  solvedByStudent: boolean;
  hintUsed: boolean;
}

interface FeedbackBanner {
  tone: "info" | "success" | "warning" | "error";
  text: string;
}

function getTileTypographyClass(tile: WallTile): string {
  const len = tile.text.length;
  const sizeClass =
    len > 30
      ? "text-[11px] sm:text-xs leading-snug"
      : len > 20
        ? "text-xs sm:text-[13px] leading-snug"
        : "text-xs sm:text-sm leading-snug";

  switch (tile.kind) {
    case "code":
      return `${sizeClass} font-mono font-semibold tracking-tight`;
    case "formula":
    case "expression":
      return `${sizeClass} font-mono font-bold`;
    case "quote":
      return `${sizeClass} font-serif italic font-medium`;
    case "date":
      return `${sizeClass} font-bold tabular-nums`;
    default:
      return `${sizeClass} font-semibold`;
  }
}

function getTileKindBadge(kind: WallTile["kind"]): string | null {
  switch (kind) {
    case "code":
      return "code";
    case "formula":
      return "formula";
    case "quote":
      return "quote";
    case "date":
      return "date";
    default:
      return null;
  }
}

export function ConnectionsWallView({
  topics,
  onAttemptComplete,
  onPrincipleAttempt,
  onPracticeTopic,
}: Props) {
  const [subjectFilter, setSubjectFilter] =
    useState<WallSubjectFilter>("mixed");
  const [yearFilter, setYearFilter] = useState<WallYearFilter>("all");
  const [unlockedOnly, setUnlockedOnly] = useState(false);
  const [seed, setSeed] = useState(1);

  const wall = useMemo(
    () =>
      buildConnectionsWall({
        topics,
        subjectFilter,
        yearFilter,
        unlockedOnly,
        seed,
      }),
    [topics, subjectFilter, yearFilter, unlockedOnly, seed]
  );

  // Board gameplay state keyed cleanly to wall.id via reset helper
  const [tileOrder, setTileOrder] = useState<string[] | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [resolvedRows, setResolvedRows] = useState<ResolvedRow[]>([]);
  const [mistakes, setMistakes] = useState(0);
  const [previousGuessKeys, setPreviousGuessKeys] = useState<Set<string>>(
    () => new Set()
  );
  const [feedback, setFeedback] = useState<FeedbackBanner | null>(null);
  const [shakingIds, setShakingIds] = useState<string[]>([]);
  const [hintGroupId, setHintGroupId] = useState<string | null>(null);
  const [hintSpotlightIds, setHintSpotlightIds] = useState<string[]>([]);
  const [hintedGroupIds, setHintedGroupIds] = useState<Set<string>>(
    () => new Set()
  );
  const [wallsClearedSession, setWallsClearedSession] = useState(0);
  const [rowStartedAt, setRowStartedAt] = useState<number>(() => Date.now());

  const resolvedGroupIds = useMemo(
    () => new Set(resolvedRows.map((r) => r.group.id)),
    [resolvedRows]
  );

  const remainingGroups = useMemo(
    () => wall.groups.filter((g) => !resolvedGroupIds.has(g.id)),
    [wall.groups, resolvedGroupIds]
  );

  const activeTiles = useMemo(() => {
    const remaining = wall.tiles.filter((t) => !resolvedGroupIds.has(t.groupId));
    if (!tileOrder) return remaining;
    const rank = new Map(tileOrder.map((id, idx) => [id, idx]));
    return [...remaining].sort(
      (a, b) => (rank.get(a.id) ?? 999) - (rank.get(b.id) ?? 999)
    );
  }, [wall.tiles, resolvedGroupIds, tileOrder]);

  const isWallFinished =
    resolvedRows.length === wall.groups.length && wall.groups.length > 0;
  const solvedByStudentCount = resolvedRows.filter(
    (r) => r.solvedByStudent
  ).length;
  const mistakesRemaining = Math.max(0, MAX_MISTAKES - mistakes);

  const topicById = useMemo(
    () => new Map(topics.map((t) => [t.id, t])),
    [topics]
  );

  function resetWallState(nextSeed?: number) {
    if (typeof nextSeed === "number") {
      setSeed(nextSeed);
    }
    setTileOrder(null);
    setSelectedIds([]);
    setResolvedRows([]);
    setMistakes(0);
    setPreviousGuessKeys(new Set());
    setFeedback(null);
    setShakingIds([]);
    setHintGroupId(null);
    setHintSpotlightIds([]);
    setHintedGroupIds(new Set());
    setRowStartedAt(Date.now());
  }

  function logGroupOutcome(
    group: WallGroup,
    solved: boolean,
    usedHint: boolean,
    elapsedMs: number
  ) {
    const question = createWallAttemptQuestion(group, wall.id);
    onAttemptComplete({
      topicId: group.topicId,
      question,
      activityType: "connections_wall",
      answerGiven: solved
        ? group.tiles.map((t) => t.text).join(" | ")
        : "unsolved_revealed",
      correct: solved,
      hintsUsed: usedHint ? 1 : 0,
      confidence: usedHint ? "low" : "medium",
      timeTakenMs: Math.max(1_000, elapsedMs),
      misconceptionTag: solved ? null : `wall-contrast:${group.topicSlug}`,
    });

    // Light principle boost on cleared rows
    if (solved && onPrincipleAttempt) {
      const topic = topicById.get(group.topicId);
      const primaryPrinciple = topic?.principles[0];
      if (topic && primaryPrinciple) {
        onPrincipleAttempt({
          topic,
          principleSlug: primaryPrinciple.slug,
          prompt: `Connections Wall link: ${group.connectionTitle}`,
          expectedAnswer: primaryPrinciple.answer,
          correct: true,
          confidence: usedHint ? "low" : "medium",
          timeTakenMs: Math.max(1_000, elapsedMs),
        });
      }
    }
  }

  function toggleTile(tileId: string) {
    if (isWallFinished) return;
    setShakingIds([]);
    setSelectedIds((prev) => {
      if (prev.includes(tileId)) {
        return prev.filter((id) => id !== tileId);
      }
      if (prev.length >= 4) return prev;
      return [...prev, tileId];
    });
  }

  function handleShuffleRemaining() {
    if (activeTiles.length <= 1) return;
    const ids = activeTiles.map((t) => t.id);
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    setTileOrder(ids);
  }

  function handleHint() {
    if (isWallFinished || remainingGroups.length === 0) return;

    // Stage 1: Show a subtle link clue for one remaining group
    const targetGroup =
      remainingGroups.find((g) => g.id === hintGroupId) ?? remainingGroups[0];

    if (hintGroupId !== targetGroup.id) {
      setHintGroupId(targetGroup.id);
      setHintSpotlightIds([]);
      setHintedGroupIds((prev) => new Set(prev).add(targetGroup.id));
      setFeedback({
        tone: "info",
        text: `Clue for one row: ${targetGroup.linkHint}`,
      });
      return;
    }

    // Stage 2: Spotlight 2 tiles belonging to that same group
    const pairIds = targetGroup.tileIds.slice(0, 2);
    setHintSpotlightIds(pairIds);
    setHintedGroupIds((prev) => new Set(prev).add(targetGroup.id));
    setFeedback({
      tone: "info",
      text: `Two matching tiles are spotlighted in gold! Clue: ${targetGroup.linkHint}`,
    });
  }

  function revealAllRemaining(reasonText: string) {
    if (remainingGroups.length === 0) return;
    const elapsed = Date.now() - rowStartedAt;
    const revealed: ResolvedRow[] = remainingGroups.map((group) => ({
      group,
      solvedByStudent: false,
      hintUsed: hintedGroupIds.has(group.id),
    }));

    for (const row of revealed) {
      logGroupOutcome(row.group, false, row.hintUsed, elapsed);
    }

    setResolvedRows((prev) => [...prev, ...revealed]);
    setSelectedIds([]);
    setHintGroupId(null);
    setHintSpotlightIds([]);
    setFeedback({
      tone: "warning",
      text: reasonText,
    });
  }

  function handleSubmitGuess() {
    if (selectedIds.length !== 4 || isWallFinished) return;

    const result = evaluateWallGuess({
      selectedTileIds: selectedIds,
      remainingGroups,
      allTiles: wall.tiles,
      previousGuessKeys,
    });

    if (result.status === "already_tried") {
      setFeedback({
        tone: "info",
        text: "You already tried those exact 4 tiles — no mistake counted!",
      });
      return;
    }

    const nextKeys = new Set(previousGuessKeys);
    if (result.guessKey) nextKeys.add(result.guessKey);
    setPreviousGuessKeys(nextKeys);

    if (result.status === "solved" && result.solvedGroup) {
      const solvedGroup = result.solvedGroup;
      const elapsed = Date.now() - rowStartedAt;
      const usedHint = hintedGroupIds.has(solvedGroup.id);

      logGroupOutcome(solvedGroup, true, usedHint, elapsed);

      const nextResolved: ResolvedRow[] = [
        ...resolvedRows,
        { group: solvedGroup, solvedByStudent: true, hintUsed: usedHint },
      ];

      // Auto-clear the final 4 tiles immediately if only 1 group remains!
      const stillLeft = remainingGroups.filter((g) => g.id !== solvedGroup.id);
      if (stillLeft.length === 1) {
        const finalGroup = stillLeft[0];
        const finalHint = hintedGroupIds.has(finalGroup.id);
        logGroupOutcome(finalGroup, true, finalHint, 1_500);
        nextResolved.push({
          group: finalGroup,
          solvedByStudent: true,
          hintUsed: finalHint,
        });
      }

      setResolvedRows(nextResolved);
      setSelectedIds([]);
      setRowStartedAt(Date.now());
      if (hintGroupId === solvedGroup.id) {
        setHintGroupId(null);
        setHintSpotlightIds([]);
      }

      if (nextResolved.length === wall.groups.length) {
        setWallsClearedSession((c) => c + 1);
        setFeedback({
          tone: "success",
          text:
            mistakes === 0
              ? "Flawless 4×4 Wall Cleared! Every hidden link revealed (FSRS Hard light boost logged)."
              : "Wall Cleared! All 4 hidden links unlocked (FSRS Hard light boost logged).",
        });
      } else {
        setFeedback({
          tone: "success",
          text: `Link found: "${solvedGroup.connectionTitle}" — FSRS capped at Hard (light boost).`,
        });
      }
      return;
    }

    // Wrong guess ("one_away" or "incorrect")
    const nextMistakes = mistakes + 1;
    setMistakes(nextMistakes);
    setShakingIds(selectedIds);
    window.setTimeout(() => setShakingIds([]), 420);

    if (nextMistakes >= MAX_MISTAKES) {
      revealAllRemaining(
        "Out of tries — here are the remaining hidden links so you can spot the contrast!"
      );
      return;
    }

    if (result.status === "one_away") {
      setFeedback({
        tone: "warning",
        text: result.isConfusableTrap
          ? "One away! Careful — one tile belongs to a closely confusable topic."
          : "One away! 3 of your 4 tiles belong together.",
      });
    } else {
      setFeedback({
        tone: "error",
        text: `Not a match (${MAX_MISTAKES - nextMistakes} ${MAX_MISTAKES - nextMistakes === 1 ? "try" : "tries"} left). Try shuffling to spot a fresh link!`,
      });
    }
  }

  const activeSubjectLabel =
    SUBJECT_OPTIONS.find((s) => s.id === subjectFilter)?.label ??
    "Mixed (All 7)";

  return (
    <div className="space-y-4">
      {/* Header Card */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-indigo-600 dark:text-indigo-400">
            <LayoutGrid className="h-4 w-4" />
            <span>Only Connect • 4×4 Wall • Zero Typing</span>
          </div>
          <h2 className="mt-1 text-lg font-bold text-slate-900 dark:text-slate-100">
            KS3 Connections Wall — {activeSubjectLabel}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Tap 4 tiles that share a hidden curriculum link to clear a row.
            Recognition &amp; categorisation is FSRS-weighted at{" "}
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              Hard (light principle boost)
            </span>
            .
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Mistakes Remaining Pips */}
          <div
            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800/80"
            aria-label={`${mistakesRemaining} of ${MAX_MISTAKES} tries remaining`}
          >
            <span className="font-semibold text-slate-600 dark:text-slate-300">
              Tries
            </span>
            <div className="flex items-center gap-1">
              {Array.from({ length: MAX_MISTAKES }).map((_, idx) => {
                const alive = idx < mistakesRemaining;
                return (
                  <span
                    key={idx}
                    className={`h-2.5 w-2.5 rounded-full transition ${
                      alive
                        ? "bg-indigo-600 dark:bg-indigo-400"
                        : "bg-slate-300 dark:bg-slate-600"
                    }`}
                  />
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-1.5 rounded-xl bg-amber-50 px-3 py-2 text-amber-900 ring-1 ring-amber-200 dark:bg-amber-950/50 dark:text-amber-200 dark:ring-amber-500/30">
            <Trophy className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            <span className="font-mono text-xs font-bold">
              {wallsClearedSession} cleared
            </span>
          </div>

          <button
            type="button"
            onClick={() => resetWallState(seed + 1)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            New Wall
          </button>
        </div>
      </div>

      {/* Subject, Year & Confusable Controls */}
      <div className="space-y-2.5 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-1.5">
          {SUBJECT_OPTIONS.map((sub) => (
            <button
              key={sub.id}
              type="button"
              onClick={() => {
                setSubjectFilter(sub.id);
                resetWallState(seed + 1);
              }}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                subjectFilter === sub.id
                  ? "bg-indigo-600 text-white shadow-2xs"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              }`}
            >
              {sub.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Year:
            </span>
            {(["all", 7, 8, 9] as const).map((yr) => (
              <button
                key={String(yr)}
                type="button"
                onClick={() => {
                  setYearFilter(yr);
                  resetWallState(seed + 1);
                }}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                  yearFilter === yr
                    ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                }`}
              >
                {yr === "all" ? "Y7–9" : `Y${yr}`}
              </button>
            ))}

            <button
              type="button"
              onClick={() => {
                setUnlockedOnly((v) => !v);
                resetWallState(seed + 1);
              }}
              className={`ml-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                unlockedOnly
                  ? "bg-emerald-600 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              }`}
            >
              {unlockedOnly ? "Unlocked Topics Only ✓" : "Include All Topics"}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {wall.confusablePairCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-violet-100 px-2.5 py-0.5 text-[11px] font-semibold text-violet-800 dark:bg-violet-500/20 dark:text-violet-300">
                <Zap className="h-3 w-3" />
                {wall.confusablePairCount} Confusable{" "}
                {wall.confusablePairCount === 1 ? "Pair" : "Pairs"} Active
              </span>
            )}
            {(wall.relaxedYearFilter || wall.relaxedUnlockFilter) && (
              <span className="text-[11px] text-slate-400 dark:text-slate-500">
                Topped up from same subject to fill 4 rows
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Feedback Toast */}
      {feedback && (
        <div
          role="status"
          className={`flex items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold ${
            feedback.tone === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-950/40 dark:text-emerald-200"
              : feedback.tone === "warning"
                ? "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/40 dark:text-amber-200"
                : feedback.tone === "error"
                  ? "border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-200"
                  : "border-indigo-200 bg-indigo-50 text-indigo-900 dark:border-indigo-500/30 dark:bg-indigo-950/40 dark:text-indigo-200"
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Dismiss message"
            className="rounded p-0.5 opacity-70 hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Main 4×4 Wall Cabinet */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-900 p-3.5 shadow-sm sm:p-5 dark:border-slate-800 dark:bg-slate-950">
        {/* Solved / Revealed Category Rows */}
        {resolvedRows.length > 0 && (
          <div className="space-y-2.5">
            {resolvedRows.map(({ group, solvedByStudent, hintUsed }) => {
              const palette = ROW_COLOR_CLASSES[group.color];
              const linkedTopic = topicById.get(group.topicId);
              return (
                <div
                  key={group.id}
                  className={`rounded-xl border p-3.5 shadow-xs transition ${palette.banner}`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${palette.badge}`}
                        >
                          {group.subjectName} • Y{group.yearGroup}
                        </span>
                        {solvedByStudent ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-slate-900/70 dark:text-emerald-300">
                            <CheckCircle2 className="h-3 w-3" />
                            Cleared · FSRS Hard
                            {hintUsed ? " (hinted)" : ""}
                          </span>
                        ) : (
                          <span className="rounded-full bg-white/75 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-900/70 dark:text-slate-300">
                            Revealed
                          </span>
                        )}
                      </div>
                      <h3 className={`text-sm font-extrabold ${palette.title}`}>
                        {group.connectionTitle}
                      </h3>
                    </div>

                    {onPracticeTopic && linkedTopic?.template_id && (
                      <button
                        type="button"
                        onClick={() => onPracticeTopic(linkedTopic)}
                        className="inline-flex items-center gap-1 rounded-lg bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-slate-800 ring-1 ring-slate-200 hover:bg-white dark:bg-slate-900/80 dark:text-slate-200 dark:ring-slate-700 dark:hover:bg-slate-900"
                      >
                        Practise
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    )}
                  </div>

                  {/* The 4 Grouped Tiles */}
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {group.tiles.map((t) => (
                      <span
                        key={t.id}
                        className={`rounded-lg px-2.5 py-1 text-xs ring-1 ${palette.chip} ${
                          t.kind === "code" ||
                          t.kind === "formula" ||
                          t.kind === "expression"
                            ? "font-mono font-semibold"
                            : t.kind === "quote"
                              ? "font-serif italic"
                              : "font-semibold"
                        }`}
                      >
                        {t.text}
                      </span>
                    ))}
                  </div>

                  {/* Pedagogical Contrast Note */}
                  <p className={`mt-2 text-xs leading-relaxed ${palette.subtext}`}>
                    {group.contrastNote}
                  </p>
                </div>
              );
            })}
          </div>
        )}

        {/* Active Unsolved Tiles Grid (4×4 on iPad/Desktop, 2×N on narrow phones) */}
        {activeTiles.length > 0 && (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
            {activeTiles.map((tile) => {
              const selIndex = selectedIds.indexOf(tile.id);
              const isSelected = selIndex !== -1;
              const isShaking = shakingIds.includes(tile.id);
              const isSpotlighted = hintSpotlightIds.includes(tile.id);
              const kindBadge = getTileKindBadge(tile.kind);

              return (
                <button
                  key={tile.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => toggleTile(tile.id)}
                  className={`relative flex min-h-[84px] touch-manipulation select-none flex-col items-center justify-center rounded-xl px-2.5 py-3 text-center transition sm:min-h-[96px] sm:px-3 ${
                    isShaking ? "wall-tile-shake" : ""
                  } ${
                    isSelected
                      ? "scale-[0.98] bg-indigo-600 text-white shadow-md ring-2 ring-indigo-300"
                      : isSpotlighted
                        ? "bg-amber-50 text-slate-900 ring-2 ring-amber-400 hover:bg-amber-100 dark:bg-amber-950/60 dark:text-amber-100 dark:ring-amber-400"
                        : "bg-slate-100 text-slate-900 shadow-2xs ring-1 ring-slate-200/80 hover:bg-white active:scale-[0.98] dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-700 dark:hover:bg-slate-700/90"
                  }`}
                >
                  {isSelected && (
                    <span className="absolute top-1.5 right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-white/25 font-mono text-[10px] font-bold text-white">
                      {selIndex + 1}
                    </span>
                  )}
                  {!isSelected && kindBadge && (
                    <span className="absolute top-1.5 left-2 text-[9px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      {kindBadge}
                    </span>
                  )}
                  <span className={getTileTypographyClass(tile)}>
                    {tile.text}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Action Controls (Large iPad-friendly touch targets) */}
        {!isWallFinished && (
          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleShuffleRemaining}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 px-3.5 py-2.5 text-xs font-semibold text-slate-200 ring-1 ring-slate-700 hover:bg-slate-700"
              >
                <Shuffle className="h-3.5 w-3.5" />
                Shuffle
              </button>
              <button
                type="button"
                disabled={selectedIds.length === 0}
                onClick={() => setSelectedIds([])}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 px-3.5 py-2.5 text-xs font-semibold text-slate-200 ring-1 ring-slate-700 hover:bg-slate-700 disabled:opacity-40"
              >
                Deselect
              </button>
              <button
                type="button"
                onClick={handleHint}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500/20 px-3.5 py-2.5 text-xs font-semibold text-amber-200 ring-1 ring-amber-400/40 hover:bg-amber-500/30"
              >
                <Lightbulb className="h-3.5 w-3.5" />
                {hintGroupId ? "Spotlight 2 Tiles" : "Hint"}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {mistakes > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    revealAllRemaining(
                      "Wall revealed — review the links and try a fresh wall!"
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 px-3 py-2.5 text-xs font-semibold text-slate-300 ring-1 ring-slate-700 hover:bg-slate-700"
                >
                  <Eye className="h-3.5 w-3.5" />
                  Reveal
                </button>
              )}
              <button
                type="button"
                disabled={selectedIds.length !== 4}
                onClick={handleSubmitGuess}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-500 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-indigo-400 disabled:bg-slate-700 disabled:text-slate-400"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Submit ({selectedIds.length}/4)
              </button>
            </div>
          </div>
        )}
      </div>

      {/* End-of-Wall Debrief & Discriminative Contrast Summary */}
      {isWallFinished && (
        <div className="space-y-4 rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50/90 via-white to-violet-50/80 p-5 shadow-xs dark:border-indigo-500/30 dark:from-indigo-950/45 dark:via-slate-900 dark:to-violet-950/40">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                Wall Debrief
              </span>
              <h3 className="mt-0.5 text-base font-extrabold text-slate-900 dark:text-slate-100">
                {solvedByStudentCount === 4 && mistakes === 0
                  ? "Perfect Only Connect Wall! 4/4 with Zero Mistakes"
                  : solvedByStudentCount === 4
                    ? `Wall Cleared! 4/4 Groups Solved (${mistakes} ${mistakes === 1 ? "mistake" : "mistakes"})`
                    : `${solvedByStudentCount}/4 Groups Solved — Links Unlocked`}
              </h3>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                Every cleared row logged an FSRS{" "}
                <span className="font-semibold">Hard</span> recognition update
                plus a light principle boost — zero illusory mastery inflation.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {subjectFilter !== "mixed" && (
                <button
                  type="button"
                  onClick={() => {
                    setSubjectFilter("mixed");
                    resetWallState(seed + 1);
                  }}
                  className="rounded-xl border border-indigo-200 bg-white px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 dark:border-indigo-500/30 dark:bg-slate-900 dark:text-indigo-300 dark:hover:bg-indigo-950/60"
                >
                  Try Mixed 7-Subject Wall
                </button>
              )}
              <button
                type="button"
                onClick={() => resetWallState(seed + 1)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-indigo-700"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Next Wall
              </button>
            </div>
          </div>

          {wall.confusablePairs.length > 0 && (
            <div className="rounded-xl border border-violet-200 bg-white/85 p-3.5 dark:border-violet-500/30 dark:bg-slate-900/75">
              <div className="flex items-center gap-1.5 text-xs font-bold text-violet-800 dark:text-violet-300">
                <Zap className="h-3.5 w-3.5" />
                <span>
                  Discriminative Contrast — Confusable Pairs on This Wall
                </span>
              </div>
              <ul className="mt-2 space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                {wall.confusablePairs.map((pair) => (
                  <li
                    key={`${pair.groupAId}-${pair.groupBId}`}
                    className="flex flex-wrap items-center gap-1.5"
                  >
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {pair.titleA}
                    </span>
                    <span className="font-mono text-violet-600 dark:text-violet-400">
                      ↔
                    </span>
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {pair.titleB}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

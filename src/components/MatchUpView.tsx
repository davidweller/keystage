"use client";

import { useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Link2,
  MoonStar,
  RefreshCw,
  Sparkles,
  Trophy,
} from "lucide-react";
import type {
  ActivityType,
  ConfidenceLevel,
  GeneratedQuestion,
} from "@/lib/types";
import type { DemoTopic } from "@/lib/demo-data";
import {
  buildMatchUpBoard,
  canSnapDomino,
  createMatchUpAttemptQuestion,
  isDominoLoopClosed,
  type DominoTile,
  type MatchUpPlayMode,
  type MatchUpSubjectFilter,
  type MatchUpYearFilter,
  type MemoryCard,
} from "@/lib/learning/match-up";
import { RichMathText } from "./RichMathText";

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
}

const SUBJECT_OPTIONS: Array<{ id: MatchUpSubjectFilter; label: string }> = [
  { id: "all", label: "Cosy Mix (All 7)" },
  { id: "ks3-maths", label: "Maths" },
  { id: "ks3-science", label: "Science" },
  { id: "ks3-english", label: "English" },
  { id: "ks3-history", label: "History" },
  { id: "ks3-geography", label: "Geography" },
  { id: "ks3-rpe", label: "RPE" },
  { id: "ks3-computing", label: "Computing" },
];

const SUBJECT_BADGE: Record<string, string> = {
  "ks3-maths": "bg-indigo-100 text-indigo-800 dark:bg-indigo-500/20 dark:text-indigo-200",
  "ks3-science": "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200",
  "ks3-english": "bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-200",
  "ks3-history": "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200",
  "ks3-geography": "bg-teal-100 text-teal-800 dark:bg-teal-500/20 dark:text-teal-200",
  "ks3-rpe": "bg-purple-100 text-purple-800 dark:bg-purple-500/20 dark:text-purple-200",
  "ks3-computing": "bg-cyan-100 text-cyan-800 dark:bg-cyan-500/20 dark:text-cyan-200",
};

export function MatchUpView({ topics, onAttemptComplete }: Props) {
  const [playMode, setPlayMode] = useState<MatchUpPlayMode>("memory_pairs");
  const [subjectFilter, setSubjectFilter] = useState<MatchUpSubjectFilter>("all");
  const [yearFilter, setYearFilter] = useState<MatchUpYearFilter>("all");
  const [cosyFaceUp, setCosyFaceUp] = useState(false);
  const [seed, setSeed] = useState(1);
  const [boardsCleared, setBoardsCleared] = useState(0);

  const board = useMemo(
    () =>
      buildMatchUpBoard({
        subjectFilter,
        yearFilter,
        seed,
        pairCount: 6,
      }),
    [subjectFilter, yearFilter, seed]
  );

  // Memory Pairs state
  const [flippedIds, setFlippedIds] = useState<string[]>([]);
  const [matchedPairIds, setMatchedPairIds] = useState<string[]>([]);
  const [lastMatchedNote, setLastMatchedNote] = useState<string | null>(null);
  const [gentleNudge, setGentleNudge] = useState<string | null>(null);
  const [moves, setMoves] = useState(0);
  const [boardLogged, setBoardLogged] = useState(false);
  const [lastModalityNote, setLastModalityNote] = useState<string | null>(null);
  const startedAtRef = useRef<number>(Date.now());

  // Domino Chain state
  const [placedChain, setPlacedChain] = useState<DominoTile[]>(() => [
    board.starterDomino,
  ]);
  const [remainingHand, setRemainingHand] = useState<DominoTile[]>(
    () => board.dominoHand
  );
  const [wrongDominoId, setWrongDominoId] = useState<string | null>(null);

  const pairById = useMemo(
    () => new Map(board.pairs.map((p) => [p.id, p])),
    [board.pairs]
  );

  function resetBoard(
    nextSeed: number,
    nextSub = subjectFilter,
    nextYr = yearFilter
  ) {
    const fresh = buildMatchUpBoard({
      subjectFilter: nextSub,
      yearFilter: nextYr,
      seed: nextSeed,
      pairCount: 6,
    });
    setSeed(nextSeed);
    setFlippedIds([]);
    setMatchedPairIds([]);
    setLastMatchedNote(null);
    setGentleNudge(null);
    setMoves(0);
    setBoardLogged(false);
    setLastModalityNote(null);
    setPlacedChain([fresh.starterDomino]);
    setRemainingHand(fresh.dominoHand);
    setWrongDominoId(null);
    startedAtRef.current = Date.now();
  }

  function logBoardCompletion(mode: MatchUpPlayMode) {
    if (boardLogged || board.pairs.length === 0) return;
    setBoardLogged(true);
    setBoardsCleared((c) => c + 1);

    // Log a gentle wind-down match_up review on the distinct topics featured (up to 2)
    const seenTopics = new Set<string>();
    let note = "Wind-Down Match-Up logged.";
    for (const pair of board.pairs) {
      if (seenTopics.has(pair.topicSlug)) continue;
      seenTopics.add(pair.topicSlug);
      const { topicId, question } = createMatchUpAttemptQuestion(pair, mode, topics);
      const fb = onAttemptComplete({
        topicId,
        question,
        activityType: "match_up",
        answerGiven: `${pair.leftText} ↔ ${pair.rightText}`,
        correct: true,
        hintsUsed: cosyFaceUp ? 1 : 0,
        confidence: "medium",
        timeTakenMs: Math.max(4000, Date.now() - startedAtRef.current),
        misconceptionTag: null,
      });
      note = fb.modalityNote;
      if (seenTopics.size >= 2) break;
    }
    setLastModalityNote(note);
  }

  function handleCardTap(card: MemoryCard) {
    if (matchedPairIds.includes(card.pairId)) return;
    if (flippedIds.includes(card.cardId)) return;

    // If two unmatched cards were left visible, start fresh with this tap
    if (flippedIds.length >= 2) {
      setFlippedIds([card.cardId]);
      setGentleNudge(null);
      return;
    }

    const nextFlipped = [...flippedIds, card.cardId];
    setFlippedIds(nextFlipped);

    if (nextFlipped.length === 2) {
      setMoves((m) => m + 1);
      const first = board.memoryCards.find((c) => c.cardId === nextFlipped[0]);
      const second = card;
      if (first && first.pairId === second.pairId && first.side !== second.side) {
        const nextMatched = [...matchedPairIds, first.pairId];
        setMatchedPairIds(nextMatched);
        setFlippedIds([]);
        setGentleNudge(null);
        const p = pairById.get(first.pairId);
        if (p) setLastMatchedNote(`${p.leftText} ↔ ${p.rightText} — ${p.note}`);
        if (nextMatched.length === board.pairs.length) {
          logBoardCompletion("memory_pairs");
        }
      } else {
        setGentleNudge("Not a match — take your time and try another pair.");
        window.setTimeout(() => {
          setFlippedIds((curr) =>
            curr.length === 2 &&
            curr[0] === nextFlipped[0] &&
            curr[1] === nextFlipped[1]
              ? []
              : curr
          );
        }, 900);
      }
    }
  }

  function handleDominoTap(tile: DominoTile) {
    const tail = placedChain[placedChain.length - 1];
    if (!tail) return;
    setMoves((m) => m + 1);

    if (canSnapDomino(tail, tile)) {
      const nextChain = [...placedChain, tile];
      const nextHand = remainingHand.filter((d) => d.dominoId !== tile.dominoId);
      setPlacedChain(nextChain);
      setRemainingHand(nextHand);
      setWrongDominoId(null);
      setGentleNudge(null);
      const p = pairById.get(tile.leftPairId);
      if (p) setLastMatchedNote(`Snapped! ${p.leftText} ↔ ${p.rightText} — ${p.note}`);
      if (isDominoLoopClosed(nextChain, board.pairs.length)) {
        logBoardCompletion("domino_chain");
      }
    } else {
      setWrongDominoId(tile.dominoId);
      setGentleNudge(
        `Look for the domino whose left half matches “${tail.rightText}”.`
      );
    }
  }

  const isMemoryComplete = matchedPairIds.length === board.pairs.length;
  const isDominoComplete = isDominoLoopClosed(placedChain, board.pairs.length);
  const currentTail = placedChain[placedChain.length - 1];

  return (
    <div className="space-y-5">
      {/* Calm Wind-Down Header */}
      <div className="rounded-2xl border border-violet-200/80 bg-gradient-to-br from-violet-50/80 via-white to-teal-50/60 p-5 shadow-xs dark:border-violet-500/30 dark:from-violet-950/40 dark:via-slate-900 dark:to-teal-950/30">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-violet-700 dark:text-violet-300">
              <MoonStar className="h-3.5 w-3.5" />
              <span>Wind-Down Mode • Untimed &amp; Low-Stress</span>
            </div>
            <h2 className="text-xl font-extrabold text-slate-900 dark:text-slate-100">
              Match-Up Dominoes &amp; Memory Pairs
            </h2>
            <p className="max-w-2xl text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              A calm, untimed 5-minute cosy option for tired weeknights across all 7
              subjects. No countdown clock, no harsh penalties — just gentle active recall
              that still counts honestly as light review.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {boardsCleared > 0 && (
              <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-100 px-3 py-1.5 text-xs font-bold text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300">
                <Trophy className="h-3.5 w-3.5" />
                {boardsCleared} board{boardsCleared === 1 ? "" : "s"} relaxed
              </span>
            )}
            <button
              type="button"
              onClick={() => resetBoard(seed + 1)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-violet-700"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Fresh Deal
            </button>
          </div>
        </div>

        {/* Play Mode + Subject + Year Controls */}
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-violet-200/60 pt-3.5 dark:border-violet-500/20">
          <div className="inline-flex rounded-xl bg-white p-1 shadow-2xs dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setPlayMode("memory_pairs")}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                playMode === "memory_pairs"
                  ? "bg-violet-600 text-white"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-300"
              }`}
            >
              Memory Pairs
            </button>
            <button
              type="button"
              onClick={() => setPlayMode("domino_chain")}
              className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                playMode === "domino_chain"
                  ? "bg-violet-600 text-white"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-300"
              }`}
            >
              <Link2 className="h-3.5 w-3.5" />
              Looping Dominoes
            </button>
          </div>

          {playMode === "memory_pairs" && (
            <button
              type="button"
              onClick={() => setCosyFaceUp((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                cosyFaceUp
                  ? "border-teal-300 bg-teal-50 text-teal-800 dark:border-teal-500/40 dark:bg-teal-500/20 dark:text-teal-200"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              }`}
            >
              {cosyFaceUp ? (
                <>
                  <Eye className="h-3.5 w-3.5" />
                  Face-Up Cosy Mode: On
                </>
              ) : (
                <>
                  <EyeOff className="h-3.5 w-3.5" />
                  Face-Down Flip Mode
                </>
              )}
            </button>
          )}

          <div className="flex flex-wrap gap-1">
            {SUBJECT_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setSubjectFilter(opt.id);
                  resetBoard(seed + 1, opt.id, yearFilter);
                }}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  subjectFilter === opt.id
                    ? "bg-slate-900 text-white dark:bg-violet-500 dark:text-white"
                    : "bg-white/80 text-slate-600 hover:bg-white dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1">
            {(["all", 7, 8, 9] as const).map((yr) => (
              <button
                key={String(yr)}
                type="button"
                onClick={() => {
                  setYearFilter(yr);
                  resetBoard(seed + 1, subjectFilter, yr);
                }}
                className={`rounded-lg px-2 py-1 text-xs font-semibold transition ${
                  yearFilter === yr
                    ? "bg-teal-600 text-white"
                    : "bg-white/80 text-slate-600 hover:bg-white dark:bg-slate-800 dark:text-slate-300"
                }`}
              >
                {yr === "all" ? "Y7–9" : `Y${yr}`}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Gentle Status / Matched Note Bar */}
      {(lastMatchedNote || gentleNudge) && (
        <div
          className={`flex items-center gap-2 rounded-2xl border px-4 py-3 text-xs font-medium ${
            gentleNudge
              ? "border-amber-200 bg-amber-50/70 text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/30 dark:text-amber-200"
              : "border-emerald-200 bg-emerald-50/80 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-950/30 dark:text-emerald-200"
          }`}
        >
          <Sparkles className="h-4 w-4 shrink-0" />
          <RichMathText text={gentleNudge ?? lastMatchedNote ?? ""} />
        </div>
      )}

      {/* MODE A: MEMORY PAIRS / FACE-UP MATCH */}
      {playMode === "memory_pairs" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>
              Matched: <strong className="text-slate-900 dark:text-white">{matchedPairIds.length}</strong> /{" "}
              {board.pairs.length} pairs
            </span>
            <span>Moves: {moves} • Untimed</span>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {board.memoryCards.map((card) => {
              const isMatched = matchedPairIds.includes(card.pairId);
              const isSelected = flippedIds.includes(card.cardId);
              const isFaceVisible = cosyFaceUp || isMatched || isSelected;

              return (
                <button
                  key={card.cardId}
                  type="button"
                  disabled={isMatched}
                  onClick={() => handleCardTap(card)}
                  className={`flex min-h-[104px] flex-col items-center justify-center rounded-2xl border-2 p-3 text-center transition active:scale-[0.98] ${
                    isMatched
                      ? "border-emerald-300 bg-emerald-50/80 text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-950/30 dark:text-emerald-200"
                      : isSelected
                        ? "border-violet-500 bg-violet-50 text-violet-950 shadow-sm ring-2 ring-violet-300/60 dark:border-violet-400 dark:bg-violet-950/50 dark:text-violet-100"
                        : isFaceVisible
                          ? "border-slate-200 bg-slate-50/80 text-slate-800 hover:border-violet-300 hover:bg-violet-50/40 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100 dark:hover:border-violet-400"
                          : "border-violet-200/80 bg-gradient-to-br from-violet-100/80 to-indigo-100/60 text-violet-700 hover:border-violet-400 dark:border-violet-500/30 dark:from-violet-950/60 dark:to-indigo-950/60 dark:text-violet-300"
                  }`}
                >
                  {isFaceVisible ? (
                    <>
                      <span
                        className={`mb-1.5 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          SUBJECT_BADGE[card.subjectSlug] ?? "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {card.categoryLabel}
                      </span>
                      <span className="text-xs font-bold leading-snug sm:text-sm">
                        <RichMathText text={card.text} />
                      </span>
                      {isMatched && (
                        <CheckCircle2 className="mt-1.5 h-4 w-4 text-emerald-500" />
                      )}
                    </>
                  ) : (
                    <div className="flex flex-col items-center gap-1 opacity-80">
                      <MoonStar className="h-5 w-5" />
                      <span className="text-[11px] font-bold">Tap to flip</span>
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {isMemoryComplete && (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-500/30 dark:bg-emerald-950/30">
              <div>
                <div className="flex items-center gap-1.5 text-sm font-extrabold text-emerald-800 dark:text-emerald-200">
                  <CheckCircle2 className="h-4 w-4" />
                  All {board.pairs.length} pairs matched in {moves} calm moves!
                </div>
                {lastModalityNote && (
                  <p className="mt-0.5 text-xs text-emerald-700 dark:text-emerald-300">
                    {lastModalityNote}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => resetBoard(seed + 1)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Play Another Calm Board
              </button>
            </div>
          )}
        </div>
      )}

      {/* MODE B: LOOPING DOMINO CHAIN */}
      {playMode === "domino_chain" && (
        <div className="space-y-4">
          {/* Active Chain on the Table */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Domino Table ({placedChain.length} / {board.pairs.length} tiles linked)
                </h3>
                {!isDominoComplete && currentTail && (
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                    Next open end to match:{" "}
                    <span className="rounded-md bg-violet-100 px-2 py-0.5 font-bold text-violet-900 dark:bg-violet-500/20 dark:text-violet-200">
                      <RichMathText text={currentTail.rightText} />
                    </span>
                  </p>
                )}
              </div>
              {isDominoComplete && (
                <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Loop Closed!
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {placedChain.map((dom, idx) => {
                const isTail = idx === placedChain.length - 1 && !isDominoComplete;
                return (
                  <div key={dom.dominoId} className="flex items-center gap-1.5">
                    <div
                      className={`grid grid-cols-2 overflow-hidden rounded-xl border-2 shadow-2xs ${
                        isDominoComplete
                          ? "border-emerald-400 bg-emerald-50/50 dark:border-emerald-500/50 dark:bg-emerald-950/30"
                          : isTail
                            ? "border-violet-400 bg-white dark:border-violet-500 dark:bg-slate-900"
                            : "border-slate-300 bg-slate-50 dark:border-slate-700 dark:bg-slate-800/80"
                      }`}
                    >
                      <div className="border-r border-slate-300 px-3 py-2 text-xs font-bold text-slate-700 dark:border-slate-700 dark:text-slate-200">
                        <div className="text-[9px] font-semibold uppercase text-slate-400">
                          {idx === 0 ? "Loop End" : "Matched"}
                        </div>
                        <RichMathText text={dom.leftText} />
                      </div>
                      <div
                        className={`px-3 py-2 text-xs font-bold ${
                          isTail
                            ? "bg-violet-50 text-violet-900 dark:bg-violet-500/20 dark:text-violet-100"
                            : "text-slate-900 dark:text-slate-100"
                        }`}
                      >
                        <div className="text-[9px] font-semibold uppercase text-violet-500 dark:text-violet-300">
                          {isTail ? "Match This →" : "Links To"}
                        </div>
                        <RichMathText text={dom.rightText} />
                      </div>
                    </div>
                    {idx < placedChain.length - 1 && (
                      <span className="text-xs font-black text-emerald-500">↔</span>
                    )}
                  </div>
                );
              })}
            </div>

            {isDominoComplete && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 dark:border-emerald-500/30 dark:bg-emerald-950/30">
                <div>
                  <div className="text-sm font-extrabold text-emerald-800 dark:text-emerald-200">
                    Complete Domino Loop! The final tile closes back to{" "}
                    <RichMathText text={placedChain[0].leftText} />.
                  </div>
                  {lastModalityNote && (
                    <p className="mt-0.5 text-xs text-emerald-700 dark:text-emerald-300">
                      {lastModalityNote}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => resetBoard(seed + 1)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  New Domino Loop
                </button>
              </div>
            )}
          </div>

          {/* Remaining Domino Hand */}
          {!isDominoComplete && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Your Domino Hand — Tap the tile whose LEFT side matches the open end
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {remainingHand.map((tile) => {
                  const isWrong = wrongDominoId === tile.dominoId;
                  return (
                    <button
                      key={tile.dominoId}
                      type="button"
                      onClick={() => handleDominoTap(tile)}
                      className={`grid min-h-[76px] grid-cols-2 overflow-hidden rounded-2xl border-2 text-left transition active:scale-[0.98] ${
                        isWrong
                          ? "border-amber-400 bg-amber-50/70 dark:border-amber-500/60 dark:bg-amber-950/30"
                          : "border-slate-200 bg-white shadow-xs hover:border-violet-400 hover:shadow-sm dark:border-slate-700 dark:bg-slate-800/90 dark:hover:border-violet-400"
                      }`}
                    >
                      <div className="border-r-2 border-dashed border-slate-200 bg-violet-50/40 p-3 dark:border-slate-700 dark:bg-violet-500/10">
                        <div className="text-[10px] font-bold uppercase text-violet-600 dark:text-violet-300">
                          Left (Match)
                        </div>
                        <div className="mt-0.5 text-xs font-extrabold text-slate-900 dark:text-slate-100">
                          <RichMathText text={tile.leftText} />
                        </div>
                      </div>
                      <div className="p-3">
                        <div className="text-[10px] font-bold uppercase text-slate-400">
                          Right (Next)
                        </div>
                        <div className="mt-0.5 text-xs font-bold text-slate-700 dark:text-slate-200">
                          <RichMathText text={tile.rightText} />
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

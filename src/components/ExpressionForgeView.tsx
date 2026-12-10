"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Cpu,
  Delete,
  Eye,
  Flame,
  Lightbulb,
  RotateCcw,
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
  buildForgeEvaluationFromGrade,
  createExpressionForgeAttemptQuestion,
  filterForgePuzzles,
  tilesToDisplay,
  tilesToLatex,
  validateTileSequence,
  type ExpressionForgePuzzle,
  type ForgeCategory,
  type ForgeLiveEvaluation,
  type ForgeTile,
  type ForgeYearFilter,
} from "@/lib/learning/expression-forge";
import type { GradeResult, LiveExpressionEvaluation } from "@/lib/math/grader";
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
  onPracticeTopic?: (topic: DemoTopic) => void;
}

const CATEGORY_OPTIONS: Array<{ id: ForgeCategory; label: string }> = [
  { id: "all", label: "All Modes" },
  { id: "bidmas_negatives", label: "BIDMAS & Negatives" },
  { id: "fractions_indices", label: "Fractions & Indices" },
  { id: "algebra_forge", label: "Algebra Forge" },
  { id: "binary_hex", label: "Binary & Hex Bytes" },
];

const BIT_WEIGHTS = [128, 64, 32, 16, 8, 4, 2, 1] as const;

export function ExpressionForgeView({
  topics,
  onAttemptComplete,
  onPracticeTopic,
}: Props) {
  const [category, setCategory] = useState<ForgeCategory>("all");
  const [yearFilter, setYearFilter] = useState<ForgeYearFilter>("all");
  const [puzzleIdx, setPuzzleIdx] = useState(0);
  const [selectedTiles, setSelectedTiles] = useState<ForgeTile[]>([]);
  const [showHint, setShowHint] = useState(false);
  const [revealedSolution, setRevealedSolution] = useState(false);
  const [solvedMap, setSolvedMap] = useState<
    Record<string, { answer: string; modalityNote: string; hinted: boolean }>
  >({});
  const [liveEval, setLiveEval] = useState<ForgeLiveEvaluation | null>(null);
  const [checkingLive, setCheckingLive] = useState(false);
  const startedAtRef = useRef<number>(Date.now());
  const onAttemptRef = useRef(onAttemptComplete);
  onAttemptRef.current = onAttemptComplete;

  const puzzles = useMemo(
    () => filterForgePuzzles({ category, yearFilter }),
    [category, yearFilter]
  );

  const safeIdx = puzzles.length > 0 ? puzzleIdx % puzzles.length : 0;
  const puzzle: ExpressionForgePuzzle | undefined = puzzles[safeIdx];

  const usedOperandIds = useMemo(
    () =>
      new Set(
        selectedTiles.filter((t) => t.kind === "operand").map((t) => t.id)
      ),
    [selectedTiles]
  );

  const currentSolved = puzzle ? solvedMap[puzzle.id] : undefined;
  const solvedCount = Object.keys(solvedMap).length;

  // Live server-side verification via /api/grade (@cortex-js/compute-engine in grader.ts)
  useEffect(() => {
    if (!puzzle) {
      setLiveEval(null);
      return;
    }

    const syntax = validateTileSequence(selectedTiles);
    const operandsUsed = selectedTiles.filter((t) => t.kind === "operand").length;
    if (!syntax.ok) {
      setCheckingLive(false);
      setLiveEval({
        validSyntax: false,
        isTargetHit: false,
        operandsUsed,
        meetsMinOperands: operandsUsed >= puzzle.minOperands,
        latex: tilesToLatex(selectedTiles),
        displayText: tilesToDisplay(selectedTiles),
        evaluatedDisplay: null,
        numericValue: null,
        distanceFromTarget: null,
        feedback: syntax.reason ?? "Tap tiles below to forge your expression.",
      });
      return;
    }

    const controller = new AbortController();
    const latex = tilesToLatex(selectedTiles);
    setCheckingLive(true);

    fetch("/api/grade", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        answer: latex,
        answer_spec: {
          check_mode: puzzle.checkMode,
          expected_latex: puzzle.targetLatex,
        },
        evaluate_expression: true,
      }),
    })
      .then((res) => res.json())
      .then(
        (
          data: GradeResult & { live_evaluation?: LiveExpressionEvaluation }
        ) => {
          if (controller.signal.aborted || !data.live_evaluation) return;
          const evaluated = buildForgeEvaluationFromGrade(
            selectedTiles,
            puzzle,
            data,
            data.live_evaluation
          );
          setLiveEval(evaluated);
          setCheckingLive(false);

          if (evaluated.isTargetHit) {
            setSolvedMap((prev) => {
              if (prev[puzzle.id]) return prev;
              const { topicId, question } = createExpressionForgeAttemptQuestion(
                puzzle,
                topics
              );
              const hintsUsed = revealedSolution ? 2 : showHint ? 1 : 0;
              const fb = onAttemptRef.current({
                topicId,
                question,
                activityType: "expression_forge",
                answerGiven: evaluated.displayText,
                correct: !revealedSolution,
                hintsUsed,
                confidence: hintsUsed === 0 ? "high" : "medium",
                timeTakenMs: Math.max(1000, Date.now() - startedAtRef.current),
                misconceptionTag: null,
              });
              return {
                ...prev,
                [puzzle.id]: {
                  answer: evaluated.displayText,
                  modalityNote: fb.modalityNote,
                  hinted: hintsUsed > 0,
                },
              };
            });
          }
        }
      )
      .catch(() => {
        if (!controller.signal.aborted) {
          setCheckingLive(false);
        }
      });

    return () => controller.abort();
  }, [puzzle, selectedTiles, topics, showHint, revealedSolution]);

  function resetCurrentPuzzle(nextIdx?: number) {
    if (typeof nextIdx === "number") setPuzzleIdx(nextIdx);
    setSelectedTiles([]);
    setShowHint(false);
    setRevealedSolution(false);
    startedAtRef.current = Date.now();
  }

  function handleTapTile(tile: ForgeTile) {
    if (!puzzle || currentSolved) return;
    if (tile.kind === "operand" && usedOperandIds.has(tile.id)) return;

    // Convenience for Binary & Hex Byte Forge: auto-insert '+' between tapped bit weights
    const last = selectedTiles[selectedTiles.length - 1];
    if (
      puzzle.category === "binary_hex" &&
      tile.kind === "operand" &&
      last &&
      last.kind === "operand"
    ) {
      const plusOp = puzzle.operatorTiles.find((o) => o.latex === "+");
      if (plusOp) {
        setSelectedTiles([
          ...selectedTiles,
          { ...plusOp, id: `auto-plus-${Date.now()}` },
          tile,
        ]);
        return;
      }
    }

    const token: ForgeTile =
      tile.kind === "operand"
        ? tile
        : { ...tile, id: `${tile.id}-${Date.now()}-${Math.random()}` };
    setSelectedTiles([...selectedTiles, token]);
  }

  function handleRemoveAt(index: number) {
    if (currentSolved) return;
    setSelectedTiles((prev) => prev.filter((_, i) => i !== index));
  }

  function handleUndo() {
    if (currentSolved) return;
    setSelectedTiles((prev) => prev.slice(0, -1));
  }

  function handleClear() {
    if (currentSolved) return;
    setSelectedTiles([]);
  }

  const matchedTopic = puzzle
    ? topics.find((t) => t.slug === puzzle.topicSlug)
    : undefined;

  return (
    <div className="space-y-5">
      {/* Header & Filters */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-orange-600 dark:text-orange-400">
              <Flame className="h-3.5 w-3.5" />
              <span>Countdown • Expression Forge (Maths &amp; Computing)</span>
            </div>
            <h2 className="text-xl font-extrabold text-slate-900 dark:text-slate-100">
              Tap Tiles to Forge the Exact Target
            </h2>
            <p className="max-w-2xl text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              Construct expressions hitting numeric, algebraic, or 8-bit binary/hex targets
              using tappable tiles. Every tap is evaluated live by{" "}
              <code className="rounded bg-slate-100 px-1 py-0.5 text-[11px] dark:bg-slate-800">
                @cortex-js/compute-engine
              </code>{" "}
              — no fiddly keyboard typing needed on iPad or phone.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {solvedCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-100 px-3 py-1.5 text-xs font-bold text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300">
                <Trophy className="h-3.5 w-3.5" />
                {solvedCount} forged
              </span>
            )}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3.5 dark:border-slate-800">
          <div className="flex flex-wrap gap-1.5">
            {CATEGORY_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setCategory(opt.id);
                  resetCurrentPuzzle(0);
                }}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                  category === opt.id
                    ? "bg-orange-600 text-white shadow-2xs"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <span className="text-slate-300 dark:text-slate-700">|</span>

          <div className="flex items-center gap-1">
            {(["all", 7, 8, 9] as const).map((yr) => (
              <button
                key={String(yr)}
                type="button"
                onClick={() => {
                  setYearFilter(yr);
                  resetCurrentPuzzle(0);
                }}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  yearFilter === yr
                    ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                }`}
              >
                {yr === "all" ? "Y7–9" : `Y${yr}`}
              </button>
            ))}
          </div>
        </div>
      </div>

      {!puzzle ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
          No Expression Forge puzzles match that filter yet — switch to &ldquo;Y7–9&rdquo; or &ldquo;All Modes&rdquo;.
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-3">
          {/* Main Forge Workspace */}
          <div className="space-y-4 lg:col-span-2">
            {/* Target Banner */}
            <div className="rounded-2xl border border-orange-200 bg-gradient-to-br from-orange-50 via-amber-50/70 to-white p-5 shadow-xs dark:border-orange-500/30 dark:from-orange-950/40 dark:via-slate-900 dark:to-slate-900">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-xs font-bold text-orange-700 dark:text-orange-300">
                    <span className="rounded-md bg-orange-100 px-2 py-0.5 dark:bg-orange-500/20">
                      Puzzle {safeIdx + 1} / {puzzles.length}
                    </span>
                    <span>Y{puzzle.yearGroup}</span>
                    <span>•</span>
                    <span>{puzzle.title}</span>
                  </div>
                  <p className="mt-1.5 text-sm font-medium text-slate-700 dark:text-slate-200">
                    {puzzle.prompt}
                  </p>
                </div>

                {/* Big Target Tile */}
                <div className="flex flex-col items-center rounded-2xl border-2 border-orange-400 bg-white px-5 py-2.5 shadow-sm dark:border-orange-500/60 dark:bg-slate-950">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-orange-600 dark:text-orange-400">
                    Target
                  </span>
                  <div className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">
                    <RichMathText text={puzzle.targetDisplay} />
                  </div>
                </div>
              </div>

              {/* Binary 8-Bit Live LED Register (when in Binary & Hex mode) */}
              {puzzle.binaryMeta && (
                <div className="mt-4 rounded-xl border border-slate-200 bg-slate-900 p-3 text-slate-100 dark:border-slate-700">
                  <div className="mb-2 flex items-center justify-between text-[11px] font-semibold">
                    <span className="inline-flex items-center gap-1.5 text-cyan-300">
                      <Cpu className="h-3.5 w-3.5" />
                      Live 8-Bit Byte Register
                    </span>
                    <span className="font-mono text-amber-300">
                      {liveEval?.liveBinary
                        ? `${liveEval.liveBinary}₂ · ${liveEval.liveHex}`
                        : "00000000₂ · 0x00"}
                    </span>
                  </div>
                  <div className="grid grid-cols-8 gap-1.5 text-center font-mono">
                    {BIT_WEIGHTS.map((w, i) => {
                      const bitChar = liveEval?.liveBinary?.[i] ?? "0";
                      const isOn = bitChar === "1";
                      return (
                        <div
                          key={w}
                          className={`rounded-lg border px-1 py-1.5 transition ${
                            isOn
                              ? "border-cyan-400 bg-cyan-500/25 text-cyan-100 shadow-xs"
                              : "border-slate-700 bg-slate-800/80 text-slate-500"
                          }`}
                        >
                          <div className="text-[10px] opacity-80">{w}</div>
                          <div className="text-sm font-black">{bitChar}</div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Live Expression Tray + Live Compute Engine Readout */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Your Forged Expression (tap any chip to remove)
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleUndo}
                    disabled={selectedTiles.length === 0 || Boolean(currentSolved)}
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200 disabled:opacity-40 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    <Delete className="h-3.5 w-3.5" />
                    Undo
                  </button>
                  <button
                    type="button"
                    onClick={handleClear}
                    disabled={selectedTiles.length === 0 || Boolean(currentSolved)}
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200 disabled:opacity-40 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Clear
                  </button>
                </div>
              </div>

              {/* Forged expression chips */}
              <div
                className={`mt-3 flex min-h-[72px] flex-wrap items-center gap-2 rounded-xl border-2 border-dashed p-3 transition ${
                  currentSolved
                    ? "border-emerald-400 bg-emerald-50/70 dark:border-emerald-500/60 dark:bg-emerald-950/30"
                    : "border-slate-200 bg-slate-50/80 dark:border-slate-700 dark:bg-slate-950/50"
                }`}
              >
                {selectedTiles.length === 0 ? (
                  <span className="text-sm text-slate-400 dark:text-slate-500">
                    Tap value tiles and operators below to build your expression…
                  </span>
                ) : (
                  selectedTiles.map((t, idx) => (
                    <button
                      key={`${t.id}-${idx}`}
                      type="button"
                      onClick={() => handleRemoveAt(idx)}
                      disabled={Boolean(currentSolved)}
                      className={`min-h-[44px] min-w-[44px] rounded-xl px-3.5 py-2 text-base font-extrabold shadow-2xs transition active:scale-95 ${
                        t.kind === "operand"
                          ? "bg-indigo-600 text-white hover:bg-indigo-500"
                          : t.kind === "bracket"
                            ? "bg-amber-100 text-amber-900 hover:bg-amber-200 dark:bg-amber-500/20 dark:text-amber-200"
                            : "bg-slate-200 text-slate-900 hover:bg-slate-300 dark:bg-slate-700 dark:text-slate-100"
                      }`}
                    >
                      {t.label}
                    </button>
                  ))
                )}
              </div>

              {/* Live Compute Engine Status Bar */}
              {liveEval && (
                <div
                  className={`mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-xs font-semibold ${
                    liveEval.isTargetHit
                      ? "bg-emerald-100 text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-200"
                      : liveEval.validSyntax
                        ? "bg-indigo-50 text-indigo-900 dark:bg-indigo-500/15 dark:text-indigo-200"
                        : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {liveEval.isTargetHit ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <Sparkles className="h-4 w-4 opacity-70" />
                    )}
                    <span>{checkingLive ? "Evaluating…" : liveEval.feedback}</span>
                  </div>
                  {liveEval.evaluatedDisplay !== null && (
                    <span className="rounded-lg bg-white/80 px-2.5 py-1 font-mono text-sm font-black text-slate-900 shadow-2xs dark:bg-slate-900 dark:text-white">
                      = {liveEval.evaluatedDisplay}
                    </span>
                  )}
                </div>
              )}

              {/* Tappable Value Tiles (5–6 big tactile tiles) */}
              <div className="mt-5 space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Value Tiles (single-use each • use at least {puzzle.minOperands})
                </div>
                <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-6">
                  {puzzle.operandTiles.map((tile) => {
                    const isUsed = usedOperandIds.has(tile.id);
                    return (
                      <button
                        key={tile.id}
                        type="button"
                        disabled={isUsed || Boolean(currentSolved)}
                        onClick={() => handleTapTile(tile)}
                        className={`flex min-h-[56px] items-center justify-center rounded-2xl border-2 px-3 py-3 text-lg font-black transition active:scale-95 ${
                          isUsed
                            ? "border-slate-200 bg-slate-100 text-slate-300 line-through dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-600"
                            : "border-indigo-200 bg-gradient-to-b from-white to-indigo-50/70 text-indigo-900 shadow-xs hover:border-indigo-400 hover:shadow-sm dark:border-indigo-500/40 dark:from-slate-800 dark:to-indigo-950/40 dark:text-indigo-100 dark:hover:border-indigo-400"
                        }`}
                      >
                        {tile.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Tappable Operator & Bracket Tray */}
              <div className="mt-4 space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Operators &amp; Brackets (reusable)
                </div>
                <div className="flex flex-wrap gap-2">
                  {puzzle.operatorTiles.map((op) => (
                    <button
                      key={op.id}
                      type="button"
                      disabled={Boolean(currentSolved)}
                      onClick={() => handleTapTile(op)}
                      className={`flex min-h-[48px] min-w-[54px] items-center justify-center rounded-xl border px-4 py-2 text-lg font-extrabold transition active:scale-95 disabled:opacity-40 ${
                        op.kind === "bracket"
                          ? "border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-200"
                          : "border-slate-200 bg-slate-100 text-slate-800 hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                      }`}
                    >
                      {op.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Solved Celebration Banner */}
              {currentSolved && (
                <div className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-500/30 dark:bg-emerald-950/30">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-1.5 text-sm font-extrabold text-emerald-800 dark:text-emerald-200">
                        <CheckCircle2 className="h-4 w-4" />
                        Target Forged: {currentSolved.answer}
                      </div>
                      <p className="mt-0.5 text-xs text-emerald-700 dark:text-emerald-300">
                        {currentSolved.modalityNote}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        resetCurrentPuzzle((safeIdx + 1) % puzzles.length)
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-emerald-700"
                    >
                      Next Target
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {/* Hint & Sample Solution Controls */}
              {!currentSolved && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3.5 dark:border-slate-800">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setShowHint(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 dark:bg-amber-500/15 dark:text-amber-200"
                    >
                      <Lightbulb className="h-3.5 w-3.5" />
                      {showHint ? "Hint Shown" : "Show Hint"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setRevealedSolution(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Peek Sample Solution
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      resetCurrentPuzzle((safeIdx + 1) % puzzles.length)
                    }
                    className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-500 dark:text-indigo-400"
                  >
                    Skip to next
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {showHint && !currentSolved && (
                <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/30 dark:text-amber-200">
                  <strong>Hint:</strong> {puzzle.hint}
                </div>
              )}

              {revealedSolution && !currentSolved && (
                <div className="mt-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200">
                  <strong>Sample solution:</strong>{" "}
                  <code className="font-mono font-bold">
                    {puzzle.sampleSolutionDisplay}
                  </code>{" "}
                  (Try tapping those tiles yourself, or move on to the next puzzle!)
                </div>
              )}
            </div>
          </div>

          {/* Right Sidebar: Puzzle Picker & Topic Link */}
          <aside className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Forge Challenges ({puzzles.length})
              </h3>
              <div className="mt-2.5 max-h-96 space-y-1.5 overflow-y-auto pr-1">
                {puzzles.map((p, idx) => {
                  const isSolved = Boolean(solvedMap[p.id]);
                  const isActive = idx === safeIdx;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => resetCurrentPuzzle(idx)}
                      className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-semibold transition ${
                        isActive
                          ? "bg-orange-50 text-orange-800 ring-1 ring-orange-300 dark:bg-orange-500/20 dark:text-orange-200 dark:ring-orange-500/40"
                          : "text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800"
                      }`}
                    >
                      <span className="flex items-center gap-2 pr-2">
                        {isSolved ? (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                        ) : (
                          <span className="h-2 w-2 shrink-0 rounded-full bg-slate-300 dark:bg-slate-600" />
                        )}
                        <span>{p.title}</span>
                      </span>
                      <span className="shrink-0 text-[10px] text-slate-400">
                        Y{p.yearGroup}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {matchedTopic && onPracticeTopic && (
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Linked Curriculum Skill
                </div>
                <div className="mt-1 text-sm font-bold text-slate-900 dark:text-slate-100">
                  {matchedTopic.title}
                </div>
                <button
                  type="button"
                  onClick={() => onPracticeTopic(matchedTopic)}
                  className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-500/15 dark:text-indigo-200 dark:hover:bg-indigo-500/25"
                >
                  Open Full Practice
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}

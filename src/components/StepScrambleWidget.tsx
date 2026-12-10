"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Lightbulb,
  Lock,
  RotateCcw,
  Shuffle,
  XCircle,
} from "lucide-react";
import { RichMathText } from "./RichMathText";
import {
  evaluateScrambleOrder,
  scrambleSteps,
  type ScrambleStep,
  type StepScramblePuzzle,
} from "@/lib/learning/step-scramble";

export interface StepScrambleLockOutcome {
  correct: boolean;
  exactCount: number;
  totalCount: number;
  usedHint: boolean;
  timeTakenMs: number;
  orderedTags: string[];
}

interface Props {
  puzzle: StepScramblePuzzle;
  onLocked?: (outcome: StepScrambleLockOutcome) => void;
  compact?: boolean;
}

/**
 * Reusable cross-subject Step Scramble sequencer widget.
 * Supports both touch-friendly Tap-to-Swap (tap step A, tap step B) AND Up/Down arrows,
 * plus an Anchor Step 1 hint and Lock Sequence feedback with per-step reveal badges.
 */
export function StepScrambleWidget({ puzzle, onLocked, compact = false }: Props) {
  const [order, setOrder] = useState<ScrambleStep[]>(() => puzzle.scrambledSteps);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [locked, setLocked] = useState(false);
  const [anchoredFirst, setAnchoredFirst] = useState(false);
  const [usedHint, setUsedHint] = useState(false);
  const [reshuffleCount, setReshuffleCount] = useState(0);
  const startTimeRef = useRef<number>(Date.now());

  useEffect(() => {
    setOrder(puzzle.scrambledSteps);
    setSelectedIdx(null);
    setLocked(false);
    setAnchoredFirst(false);
    setUsedHint(false);
    setReshuffleCount(0);
    startTimeRef.current = Date.now();
  }, [puzzle.id, puzzle.scrambledSteps]);

  const evaluation = evaluateScrambleOrder(order);

  function moveStep(idx: number, dir: -1 | 1) {
    if (locked) return;
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= order.length) return;
    if (anchoredFirst && (idx === 0 || nextIdx === 0)) return;
    const copy = [...order];
    const [item] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, item);
    setOrder(copy);
    setSelectedIdx(null);
  }

  function handleTapRow(idx: number) {
    if (locked) return;
    if (anchoredFirst && idx === 0) return;

    if (selectedIdx === null) {
      setSelectedIdx(idx);
      return;
    }
    if (selectedIdx === idx) {
      setSelectedIdx(null);
      return;
    }

    // Swap selectedIdx and idx
    const copy = [...order];
    [copy[selectedIdx], copy[idx]] = [copy[idx], copy[selectedIdx]];
    setOrder(copy);
    setSelectedIdx(null);
  }

  function handleAnchorFirstHint() {
    if (locked || anchoredFirst) return;
    const firstIdx = order.findIndex((s) => s.order === 1);
    if (firstIdx !== -1 && firstIdx !== 0) {
      const copy = [...order];
      const [first] = copy.splice(firstIdx, 1);
      copy.unshift(first);
      setOrder(copy);
    }
    setAnchoredFirst(true);
    setUsedHint(true);
    setSelectedIdx(null);
  }

  function handleLockSequence() {
    if (locked) return;
    setLocked(true);
    setSelectedIdx(null);
    onLocked?.({
      correct: evaluation.isExactOrder,
      exactCount: evaluation.exactCount,
      totalCount: evaluation.totalCount,
      usedHint,
      timeTakenMs: Math.max(1_500, Date.now() - startTimeRef.current),
      orderedTags: order.map((s) => s.revealTag),
    });
  }

  function handleTryAgain() {
    const nextCount = reshuffleCount + 1;
    setReshuffleCount(nextCount);
    setOrder(scrambleSteps(puzzle.steps, nextCount * 97 + puzzle.steps.length));
    setSelectedIdx(null);
    setLocked(false);
    setAnchoredFirst(false);
    startTimeRef.current = Date.now();
  }

  return (
    <div
      className={`space-y-3 rounded-2xl border border-amber-200 bg-amber-50/45 dark:border-amber-500/30 dark:bg-amber-950/20 ${
        compact ? "p-4 text-xs" : "p-5"
      }`}
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-md bg-amber-200/80 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-950 dark:bg-amber-500/25 dark:text-amber-200">
              {puzzle.kindLabel}
            </span>
            <span className="text-[11px] font-semibold text-amber-900/80 dark:text-amber-200/80">
              {puzzle.directionLabel}
            </span>
          </div>
          <h4
            className={`font-extrabold text-slate-900 dark:text-slate-100 ${
              compact ? "text-sm" : "text-base"
            }`}
          >
            {puzzle.title}
          </h4>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            <RichMathText text={puzzle.prompt} />
          </p>
        </div>

        {!locked && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={anchoredFirst}
              onClick={handleAnchorFirstHint}
              className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-amber-900 hover:bg-amber-50 disabled:opacity-40 dark:border-amber-500/40 dark:bg-slate-900 dark:text-amber-200 dark:hover:bg-amber-950/40"
              title="Locks Step 1 in place (counts as 1 hint)"
            >
              <Lightbulb className="h-3 w-3" />
              {anchoredFirst ? "Step 1 Locked" : "Anchor Step 1"}
            </button>
          </div>
        )}
      </div>

      {!locked && (
        <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
          {selectedIdx !== null
            ? `Step #${selectedIdx + 1} selected — tap another row to swap places!`
            : "Tap any two steps to swap them, or use the Up / Down arrows."}
        </p>
      )}

      {/* Reorderable Step Cards */}
      <div className="space-y-2">
        {order.map((step, idx) => {
          const isAnchored = anchoredFirst && idx === 0;
          const isSelected = selectedIdx === idx;
          const isExact = locked && evaluation.exactPositions[idx];
          const isWrongSpot = locked && !evaluation.exactPositions[idx];

          let rowStyle =
            "border-slate-200 bg-white hover:border-indigo-300 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-indigo-400";
          if (isAnchored && !locked) {
            rowStyle =
              "border-amber-400 bg-amber-50/90 dark:border-amber-500/50 dark:bg-amber-950/40";
          } else if (isSelected) {
            rowStyle =
              "border-indigo-500 bg-indigo-50/90 ring-2 ring-indigo-300 dark:border-indigo-400 dark:bg-indigo-950/50 dark:ring-indigo-500/40";
          } else if (isExact) {
            rowStyle =
              "border-emerald-400 bg-emerald-50/90 dark:border-emerald-500/50 dark:bg-emerald-950/40";
          } else if (isWrongSpot) {
            rowStyle =
              "border-rose-300 bg-rose-50/85 dark:border-rose-500/45 dark:bg-rose-950/35";
          }

          return (
            <div
              key={step.id}
              className={`flex items-center justify-between gap-2.5 rounded-xl border-2 px-3 py-2.5 transition ${rowStyle}`}
            >
              <button
                type="button"
                disabled={locked || isAnchored}
                onClick={() => handleTapRow(idx)}
                className="flex flex-1 items-start gap-2.5 text-left disabled:cursor-default"
              >
                <span
                  className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-extrabold ${
                    isExact
                      ? "bg-emerald-600 text-white"
                      : isWrongSpot
                        ? "bg-rose-600 text-white"
                        : isSelected
                          ? "bg-indigo-600 text-white"
                          : isAnchored
                            ? "bg-amber-500 text-white"
                            : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  }`}
                >
                  {idx + 1}
                </span>
                <div className="space-y-1">
                  <p className="text-xs font-semibold leading-snug text-slate-900 dark:text-slate-100 sm:text-sm">
                    <RichMathText text={step.text} />
                  </p>
                  {(locked || isAnchored) && (
                    <span
                      className={`inline-block rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                        isExact || isAnchored
                          ? "bg-emerald-100 text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-200"
                          : "bg-rose-100 text-rose-900 dark:bg-rose-500/20 dark:text-rose-200"
                      }`}
                    >
                      {isAnchored && !locked
                        ? `Anchored: ${step.revealTag}`
                        : `True spot #${step.order} • ${step.revealTag}`}
                    </span>
                  )}
                </div>
              </button>

              {!locked && (
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    disabled={idx === 0 || (anchoredFirst && idx <= 1)}
                    onClick={() => moveStep(idx, -1)}
                    className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50 disabled:opacity-30 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                    aria-label="Move step up"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === order.length - 1 || isAnchored}
                    onClick={() => moveStep(idx, 1)}
                    className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50 disabled:opacity-30 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                    aria-label="Move step down"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Action Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        {!locked ? (
          <>
            <button
              type="button"
              onClick={handleLockSequence}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-amber-700"
            >
              <Lock className="h-3.5 w-3.5" />
              Lock Sequence
            </button>
            <button
              type="button"
              onClick={handleTryAgain}
              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
            >
              <Shuffle className="h-3.5 w-3.5" />
              Reshuffle
            </button>
          </>
        ) : (
          <div className="w-full space-y-2.5">
            <div
              className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
                evaluation.isExactOrder
                  ? "border-emerald-300 bg-emerald-50 text-emerald-950 dark:border-emerald-500/40 dark:bg-emerald-950/40 dark:text-emerald-100"
                  : "border-rose-300 bg-rose-50 text-rose-950 dark:border-rose-500/40 dark:bg-rose-950/40 dark:text-rose-100"
              }`}
            >
              <span className="inline-flex items-center gap-1.5 font-extrabold">
                {evaluation.isExactOrder ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    Perfect sequence locked ({evaluation.exactCount}/{evaluation.totalCount})!
                  </>
                ) : (
                  <>
                    <XCircle className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                    {evaluation.exactCount}/{evaluation.totalCount} in the exact spot — check the true order below!
                  </>
                )}
              </span>

              {!evaluation.isExactOrder && (
                <button
                  type="button"
                  onClick={handleTryAgain}
                  className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-slate-800 ring-1 ring-slate-200 hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-100 dark:ring-slate-700"
                >
                  <RotateCcw className="h-3 w-3" />
                  Rescramble &amp; Retry
                </button>
              )}
            </div>

            {!evaluation.isExactOrder && (
              <div className="rounded-xl border border-slate-200 bg-white/95 p-3 text-xs dark:border-slate-700 dark:bg-slate-900">
                <p className="font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                  Correct Sequence
                </p>
                <ol className="mt-1.5 space-y-1 text-slate-700 dark:text-slate-200">
                  {puzzle.steps.map((s) => (
                    <li key={s.id}>
                      <span className="font-mono font-bold text-indigo-700 dark:text-indigo-300">
                        {s.order}. [{s.revealTag}]
                      </span>{" "}
                      <RichMathText text={s.text} />
                    </li>
                  ))}
                </ol>
              </div>
            )}

            <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
              <strong>Key takeaway:</strong> {puzzle.takeawayNote}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

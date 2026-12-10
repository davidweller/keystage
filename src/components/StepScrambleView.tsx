"use client";

import { useMemo, useState } from "react";
import {
  ArrowRight,
  ListOrdered,
  RefreshCw,
  Trophy,
} from "lucide-react";
import type {
  ActivityType,
  ConfidenceLevel,
  GeneratedQuestion,
  ReviewStateRecord,
} from "@/lib/types";
import type { DemoTopic } from "@/lib/demo-data";
import {
  buildStepScrambleDeck,
  createStepScrambleAttemptQuestion,
  type ScrambleSubjectFilter,
  type ScrambleYearFilter,
  type StepScramblePuzzle,
} from "@/lib/learning/step-scramble";
import {
  StepScrambleWidget,
  type StepScrambleLockOutcome,
} from "./StepScrambleWidget";

interface Props {
  topics: DemoTopic[];
  reviewStates: Record<string, ReviewStateRecord>;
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

const SUBJECT_OPTIONS: Array<{ id: ScrambleSubjectFilter; label: string }> = [
  { id: "mixed", label: "Mixed (All Subjects)" },
  { id: "ks3-maths", label: "Maths Derivations" },
  { id: "ks3-science", label: "Science Processes" },
  { id: "ks3-computing", label: "Computing Algorithms" },
  { id: "ks3-history", label: "History Timelines" },
  { id: "ks3-geography", label: "Geography Processes" },
];

export function StepScrambleView({
  topics,
  reviewStates,
  onAttemptComplete,
  onPracticeTopic,
}: Props) {
  const [subjectFilter, setSubjectFilter] =
    useState<ScrambleSubjectFilter>("mixed");
  const [yearFilter, setYearFilter] = useState<ScrambleYearFilter>("all");
  const [unlockedOnly, setUnlockedOnly] = useState(false);
  const [seed, setSeed] = useState(1);

  const deck = useMemo(
    () =>
      buildStepScrambleDeck({
        topics,
        reviewStates,
        subjectFilter,
        yearFilter,
        unlockedOnly,
        seed,
        deckSize: 4,
      }),
    [topics, reviewStates, subjectFilter, yearFilter, unlockedOnly, seed]
  );

  const [activeIdx, setActiveIdx] = useState(0);
  const [outcomes, setOutcomes] = useState<
    Record<string, StepScrambleLockOutcome & { modalityNote: string }>
  >({});
  const [showSummary, setShowSummary] = useState(false);
  const [decksCompleted, setDecksCompleted] = useState(0);

  const currentPuzzle: StepScramblePuzzle | undefined = deck.puzzles[activeIdx];
  const currentOutcome = currentPuzzle ? outcomes[currentPuzzle.id] : undefined;
  const topicById = useMemo(
    () => new Map(topics.map((t) => [t.id, t])),
    [topics]
  );

  function resetDeck(nextSeed?: number) {
    if (typeof nextSeed === "number") setSeed(nextSeed);
    setActiveIdx(0);
    setOutcomes({});
    setShowSummary(false);
  }

  function handleLocked(puzzle: StepScramblePuzzle, outcome: StepScrambleLockOutcome) {
    // Log first-lock result honestly to FSRS (prevent retry inflation)
    if (outcomes[puzzle.id]) return;

    const q = createStepScrambleAttemptQuestion(puzzle);
    const fb = onAttemptComplete({
      topicId: puzzle.topicId,
      question: q,
      activityType: "step_scramble",
      answerGiven: outcome.orderedTags.join(" → "),
      correct: outcome.correct,
      hintsUsed: outcome.usedHint ? 1 : 0,
      confidence: outcome.usedHint ? "low" : "medium",
      timeTakenMs: outcome.timeTakenMs,
      misconceptionTag: outcome.correct
        ? null
        : `sequence-order:${puzzle.topicSlug}`,
    });

    const next = {
      ...outcomes,
      [puzzle.id]: { ...outcome, modalityNote: fb.modalityNote },
    };
    setOutcomes(next);
    if (Object.keys(next).length === deck.puzzles.length) {
      setDecksCompleted((c) => c + 1);
    }
  }

  const solvedCount = Object.values(outcomes).filter((o) => o.correct).length;

  return (
    <div className="space-y-5">
      {/* Header & Filters */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
              <ListOrdered className="h-3.5 w-3.5" />
              <span>Step Scramble • Cross-Subject Sequencer</span>
            </div>
            <h2 className="text-xl font-extrabold text-slate-900 dark:text-slate-100">
              Unscramble Derivations, Processes, Algorithms &amp; Timelines
            </h2>
            <p className="max-w-2xl text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              Scrambles 4–5 key steps from a Maths derivation, Science practical or cycle
              (digestion, osmosis, rock cycle, chromatography), Computing algorithm, Geography
              landform, or History timeline. Tap two steps to swap — then lock your sequence!
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {decksCompleted > 0 && (
              <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-100 px-3 py-1.5 text-xs font-bold text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300">
                <Trophy className="h-3.5 w-3.5" />
                {decksCompleted} set{decksCompleted === 1 ? "" : "s"} cleared
              </span>
            )}
            <button
              type="button"
              onClick={() => resetDeck(seed + 1)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              New Scramble Set
            </button>
          </div>
        </div>

        {/* Subject & Year Filters */}
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3.5 dark:border-slate-800">
          <div className="flex flex-wrap gap-1">
            {SUBJECT_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setSubjectFilter(opt.id);
                  resetDeck(seed + 1);
                }}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  subjectFilter === opt.id
                    ? "bg-indigo-600 text-white shadow-2xs"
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
                  resetDeck(seed + 1);
                }}
                className={`rounded-lg px-2 py-1 text-xs font-semibold transition ${
                  yearFilter === yr
                    ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                }`}
              >
                {yr === "all" ? "Y7–9" : `Y${yr}`}
              </button>
            ))}
          </div>

          <label className="ml-auto inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
            <input
              type="checkbox"
              checked={unlockedOnly}
              onChange={(e) => {
                setUnlockedOnly(e.target.checked);
                resetDeck(seed + 1);
              }}
              className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            Unlocked only
          </label>
        </div>
      </div>

      {/* Deck Tabs */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {deck.puzzles.map((p, idx) => {
          const out = outcomes[p.id];
          const isActive = !showSummary && idx === activeIdx;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setShowSummary(false);
                setActiveIdx(idx);
              }}
              className={`rounded-xl border px-3 py-2 text-left text-xs transition ${
                out
                  ? out.correct
                    ? "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-950/40 dark:text-emerald-200"
                    : "border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-500/40 dark:bg-rose-950/40 dark:text-rose-200"
                  : "border-slate-200 bg-white text-slate-700 hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
              } ${
                isActive ? "ring-2 ring-indigo-500 ring-offset-1 dark:ring-offset-slate-950" : ""
              }`}
            >
              <div className="flex items-center justify-between font-extrabold">
                <span>#{idx + 1} • {p.subjectName}</span>
                <span>
                  {out ? (out.correct ? "✓" : `${out.exactCount}/${out.totalCount}`) : `${p.steps.length} steps`}
                </span>
              </div>
              <p className="mt-0.5 truncate text-[11px] opacity-80">{p.kindLabel}</p>
            </button>
          );
        })}
      </div>

      {/* Summary or Active Puzzle */}
      {showSummary ? (
        <div className="space-y-4 rounded-2xl border border-indigo-200 bg-white p-6 shadow-xs dark:border-indigo-500/30 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500 text-white">
                <Trophy className="h-6 w-6" />
              </div>
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                  Step Scramble Set Complete
                </span>
                <h3 className="text-xl font-extrabold text-slate-900 dark:text-slate-100">
                  {solvedCount} / {deck.puzzles.length} Sequences Locked on First Try!
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Sequencing derivations, practicals, algorithms, and timelines strengthens
                  how steps connect in exam questions.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => resetDeck(seed + 1)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              <RefreshCw className="h-4 w-4" />
              Play Another Set
            </button>
          </div>

          <div className="space-y-2">
            {deck.puzzles.map((p) => {
              const out = outcomes[p.id];
              const topic = topicById.get(p.topicId);
              return (
                <div
                  key={p.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs dark:border-slate-700 dark:bg-slate-800/60"
                >
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`font-extrabold ${
                          out?.correct
                            ? "text-emerald-700 dark:text-emerald-400"
                            : "text-rose-700 dark:text-rose-400"
                        }`}
                      >
                        {out?.correct ? "✓" : "✗"} {p.title}
                      </span>
                      <span className="rounded bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-bold text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                        {p.subjectName} • Y{p.yearGroup}
                      </span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300">{p.takeawayNote}</p>
                  </div>
                  {topic && onPracticeTopic && (
                    <button
                      type="button"
                      onClick={() => onPracticeTopic(topic)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200"
                    >
                      Practice Topic
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        currentPuzzle && (
          <div className="space-y-3">
            <StepScrambleWidget
              puzzle={currentPuzzle}
              onLocked={(outcome) => handleLocked(currentPuzzle, outcome)}
            />

            {currentOutcome && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs dark:border-slate-800 dark:bg-slate-900">
                <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                  FSRS: {currentOutcome.modalityNote}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (activeIdx < deck.puzzles.length - 1) {
                      setActiveIdx((i) => i + 1);
                    } else {
                      setShowSummary(true);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-indigo-700"
                >
                  {activeIdx < deck.puzzles.length - 1
                    ? `Next Scramble (${activeIdx + 2}/${deck.puzzles.length})`
                    : "See Set Summary"}
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        )
      )}
    </div>
  );
}

"use client";

import { useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  Flame,
  RefreshCw,
  Sparkles,
  Trophy,
  Wrench,
  XCircle,
  Zap,
} from "lucide-react";
import type {
  ActivityType,
  ConfidenceLevel,
  GeneratedQuestion,
  ReviewStateRecord,
} from "@/lib/types";
import type { DemoTopic } from "@/lib/demo-data";
import type { GradeResult } from "@/lib/math/grader";
import { GeometryDiagram } from "./GeometryDiagram";
import { RichMathText } from "./RichMathText";
import { formatMathDisplay } from "@/lib/math/display";
import {
  buildMethodTriageRound,
  createTriageAttemptQuestion,
  type MethodTriageCard,
  type ToolChoice,
  type TriageSubjectFilter,
  type TriageYearFilter,
} from "@/lib/learning/which-tool";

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

const SUBJECT_OPTIONS: Array<{ id: TriageSubjectFilter; label: string }> = [
  { id: "mixed", label: "Mixed (4 Subjects)" },
  { id: "ks3-maths", label: "Maths" },
  { id: "ks3-science", label: "Science" },
  { id: "ks3-geography", label: "Geography" },
  { id: "ks3-computing", label: "Computing" },
];

interface TriageResult {
  choiceId: string;
  correct: boolean;
  timeMs: number;
  trapReason: string;
}

export function WhichToolView({
  topics,
  reviewStates,
  onAttemptComplete,
  onPracticeTopic,
}: Props) {
  const [subjectFilter, setSubjectFilter] =
    useState<TriageSubjectFilter>("mixed");
  const [yearFilter, setYearFilter] = useState<TriageYearFilter>("all");
  const [unlockedOnly, setUnlockedOnly] = useState(false);
  const [seed, setSeed] = useState(1);

  const round = useMemo(
    () =>
      buildMethodTriageRound({
        topics,
        reviewStates,
        subjectFilter,
        yearFilter,
        unlockedOnly,
        seed,
      }),
    [topics, reviewStates, subjectFilter, yearFilter, unlockedOnly, seed]
  );

  const [activeIdx, setActiveIdx] = useState(0);
  const [results, setResults] = useState<Record<string, TriageResult>>({});
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [showSummary, setShowSummary] = useState(false);

  // "Now solve 1 of them" end-of-round mastery challenge state
  const [solveCardId, setSolveCardId] = useState<string | null>(null);
  const [solveAnswer, setSolveAnswer] = useState("");
  const [solveSubmitting, setSolveSubmitting] = useState(false);
  const [solveResult, setSolveResult] = useState<GradeResult | null>(null);
  const [solveModalityNote, setSolveModalityNote] = useState<string | null>(null);

  const cardStartRef = useRef<number>(Date.now());
  const solveStartRef = useRef<number>(Date.now());

  const currentCard: MethodTriageCard | undefined = round.cards[activeIdx];
  const currentResult = currentCard ? results[currentCard.id] : undefined;
  const topicById = useMemo(
    () => new Map(topics.map((t) => [t.id, t])),
    [topics]
  );

  const solvableCards = useMemo(
    () => round.cards.filter((c) => Boolean(c.solvableQuestion)),
    [round.cards]
  );
  const activeSolveCard =
    solvableCards.find((c) => c.id === solveCardId) ?? solvableCards[0] ?? null;

  function resetRound(nextSeed?: number) {
    if (typeof nextSeed === "number") setSeed(nextSeed);
    setActiveIdx(0);
    setResults({});
    setStreak(0);
    setShowSummary(false);
    setSolveCardId(null);
    setSolveAnswer("");
    setSolveResult(null);
    setSolveModalityNote(null);
    cardStartRef.current = Date.now();
  }

  function handlePickTool(choice: ToolChoice) {
    if (!currentCard || currentResult) return;
    const elapsed = Math.max(800, Date.now() - cardStartRef.current);

    const nextStreak = choice.isCorrect ? streak + 1 : 0;
    setStreak(nextStreak);
    setBestStreak((b) => Math.max(b, nextStreak));

    setResults((prev) => ({
      ...prev,
      [currentCard.id]: {
        choiceId: choice.id,
        correct: choice.isCorrect,
        timeMs: elapsed,
        trapReason: choice.trapReason,
      },
    }));

    const attemptQuestion = createTriageAttemptQuestion(currentCard, round.id);
    onAttemptComplete({
      topicId: currentCard.topicId,
      question: attemptQuestion,
      activityType: "method_triage",
      answerGiven: choice.label,
      correct: choice.isCorrect,
      hintsUsed: 0,
      confidence: elapsed <= 8_000 ? "high" : "medium",
      timeTakenMs: elapsed,
      misconceptionTag: choice.isCorrect
        ? null
        : `method-triage:${currentCard.topicSlug}`,
    });
  }

  function handleNextCard() {
    if (activeIdx < round.cards.length - 1) {
      setActiveIdx((i) => i + 1);
      cardStartRef.current = Date.now();
    } else {
      setShowSummary(true);
      solveStartRef.current = Date.now();
    }
  }

  async function handleSubmitSolveBonus(e: React.FormEvent) {
    e.preventDefault();
    if (
      !activeSolveCard?.solvableQuestion ||
      !solveAnswer.trim() ||
      solveSubmitting
    ) {
      return;
    }
    setSolveSubmitting(true);
    try {
      const q = activeSolveCard.solvableQuestion;
      const res = await fetch("/api/grade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          answer: solveAnswer,
          answer_spec: q.answer_spec,
          distractors: q.distractors_json,
        }),
      });
      const graded: GradeResult = await res.json();
      setSolveResult(graded);

      if (graded.status !== "missing_unit") {
        const fb = onAttemptComplete({
          topicId: activeSolveCard.topicId,
          question: q,
          activityType: "free_response",
          answerGiven: solveAnswer,
          correct: graded.correct,
          hintsUsed: 0,
          confidence: "medium",
          timeTakenMs: Math.max(2_000, Date.now() - solveStartRef.current),
          misconceptionTag: graded.misconception_tag,
        });
        setSolveModalityNote(fb.modalityNote);
      }
    } finally {
      setSolveSubmitting(false);
    }
  }

  const answeredList = Object.values(results);
  const correctCount = answeredList.filter((r) => r.correct).length;
  const avgSeconds =
    answeredList.length > 0
      ? (
          answeredList.reduce((sum, r) => sum + r.timeMs, 0) /
          answeredList.length /
          1000
        ).toFixed(1)
      : "—";

  return (
    <div className="space-y-5">
      {/* Header & Filter Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
              <Wrench className="h-3.5 w-3.5" />
              <span>Which Tool? • Rapid Method Triage</span>
            </div>
            <h2 className="text-xl font-extrabold text-slate-900 dark:text-slate-100">
              Spot the Method Before Crunching Numbers
            </h2>
            <p className="max-w-2xl text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              Choosing the right formula or exam strategy is the #1 skill students lose marks
              on in mixed papers. Tap the tool that cracks each prompt — built straight from{" "}
              <span className="font-mono font-semibold text-indigo-700 dark:text-indigo-300">
                confusable_with
              </span>{" "}
              traps, with an optional{" "}
              <strong>&ldquo;Now solve 1 of them&rdquo;</strong> mastery bonus at the end!
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {streak > 0 && (
              <span className="inline-flex items-center gap-1 rounded-xl bg-amber-100 px-3 py-1.5 text-xs font-extrabold text-amber-900 dark:bg-amber-500/20 dark:text-amber-200">
                <Flame className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                {streak} streak
              </span>
            )}
            <button
              type="button"
              onClick={() => resetRound(seed + 1)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              New Round
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3.5 dark:border-slate-800">
          <div className="flex flex-wrap gap-1">
            {SUBJECT_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setSubjectFilter(opt.id);
                  resetRound(seed + 1);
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
                  resetRound(seed + 1);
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
                resetRound(seed + 1);
              }}
              className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            Unlocked only
          </label>
        </div>
      </div>

      {/* Progress Dots */}
      <div className="flex items-center gap-1.5">
        {round.cards.map((card, idx) => {
          const r = results[card.id];
          const isActive = !showSummary && idx === activeIdx;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => {
                setShowSummary(false);
                setActiveIdx(idx);
                cardStartRef.current = Date.now();
              }}
              className={`h-2.5 flex-1 rounded-full transition ${
                r
                  ? r.correct
                    ? "bg-emerald-500"
                    : "bg-rose-500"
                  : isActive
                    ? "bg-indigo-600"
                    : "bg-slate-200 dark:bg-slate-800"
              }`}
              aria-label={`Prompt ${idx + 1}`}
            />
          );
        })}
      </div>

      {/* END-OF-ROUND SUMMARY + "NOW SOLVE 1 OF THEM" */}
      {showSummary ? (
        <div className="space-y-5">
          <div className="rounded-2xl border border-indigo-200 bg-white p-6 shadow-xs dark:border-indigo-500/30 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500 text-white shadow-xs">
                  <Trophy className="h-6 w-6" />
                </div>
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                    Method Triage Complete
                  </span>
                  <h3 className="text-xl font-extrabold text-slate-900 dark:text-slate-100">
                    {correctCount} / {round.cards.length} Tools Nailed • Avg {avgSeconds}s/card
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Best streak this session: <strong>{bestStreak}</strong>. Rapid triage logs
                    recognition credit — solve 1 below to lock in full unassisted mastery!
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => resetRound(seed + 1)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                <RefreshCw className="h-4 w-4" />
                Another Rapid Round
              </button>
            </div>
          </div>

          {/* OPTIONAL: "NOW SOLVE 1 OF THEM" FOR FULL MASTERY CREDIT */}
          {activeSolveCard?.solvableQuestion && (
            <div className="space-y-4 rounded-2xl border-2 border-emerald-300 bg-gradient-to-br from-emerald-50/70 to-teal-50/50 p-5 shadow-xs dark:border-emerald-500/40 dark:from-emerald-950/35 dark:to-teal-950/25">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                    <Zap className="h-3.5 w-3.5" />
                    <span>Optional Bonus • Full Mastery Credit</span>
                  </div>
                  <h4 className="text-lg font-extrabold text-slate-900 dark:text-slate-100">
                    Now Solve 1 of Them!
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Turn your method choice into a real calculation for full{" "}
                    <strong>free-response FSRS mastery credit</strong>.
                  </p>
                </div>

                {solvableCards.length > 1 && (
                  <div className="flex flex-wrap gap-1">
                    {solvableCards.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          setSolveCardId(c.id);
                          setSolveAnswer("");
                          setSolveResult(null);
                          setSolveModalityNote(null);
                          solveStartRef.current = Date.now();
                        }}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                          activeSolveCard.id === c.id
                            ? "bg-emerald-600 text-white"
                            : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-emerald-50 dark:bg-slate-900 dark:text-slate-200 dark:ring-slate-700"
                        }`}
                      >
                        {c.categoryBadge.split("•")[1]?.trim() ?? c.subjectName}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-3 rounded-xl border border-emerald-200/80 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-indigo-700 dark:text-indigo-300">
                    {activeSolveCard.topicTitle}
                  </span>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200">
                    Tool:{" "}
                    {activeSolveCard.choices.find((c) => c.isCorrect)?.label}
                  </span>
                </div>

                <p className="text-base font-bold text-slate-900 dark:text-slate-100">
                  <RichMathText text={activeSolveCard.solvableQuestion.prompt_markdown} />
                </p>

                {activeSolveCard.solvableQuestion.diagram_spec && (
                  <GeometryDiagram
                    spec={activeSolveCard.solvableQuestion.diagram_spec}
                  />
                )}

                <form onSubmit={handleSubmitSolveBonus} className="flex flex-wrap gap-2 pt-1">
                  <input
                    type="text"
                    value={solveAnswer}
                    onChange={(e) => setSolveAnswer(e.target.value)}
                    disabled={Boolean(solveResult && solveResult.status !== "missing_unit")}
                    placeholder={
                      activeSolveCard.solvableQuestion.answer_spec.unit
                        ? `Enter answer (unit: ${activeSolveCard.solvableQuestion.answer_spec.unit})...`
                        : "Enter your final answer..."
                    }
                    className="flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-600 dark:bg-slate-950 dark:text-slate-100"
                  />
                  <button
                    type="submit"
                    disabled={
                      !solveAnswer.trim() ||
                      solveSubmitting ||
                      Boolean(solveResult && solveResult.status !== "missing_unit")
                    }
                    className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-40"
                  >
                    {solveSubmitting ? "Checking..." : "Check Answer"}
                  </button>
                </form>

                {solveResult && (
                  <div
                    className={`space-y-1.5 rounded-xl border p-3 text-xs ${
                      solveResult.correct
                        ? "border-emerald-300 bg-emerald-50 text-emerald-950 dark:border-emerald-500/40 dark:bg-emerald-950/40 dark:text-emerald-100"
                        : "border-rose-300 bg-rose-50 text-rose-950 dark:border-rose-500/40 dark:bg-rose-950/40 dark:text-rose-100"
                    }`}
                  >
                    <p className="font-bold">
                      {solveResult.correct ? "✓ Full Mastery Credit Earned! " : "Not quite — "}
                      {solveResult.feedback}
                    </p>
                    {!solveResult.correct && (
                      <p>
                        Expected answer:{" "}
                        <strong className="font-mono">
                          {formatMathDisplay(
                            activeSolveCard.solvableQuestion.answer_spec.expected_latex
                          )}
                          {activeSolveCard.solvableQuestion.answer_spec.unit
                            ? ` ${activeSolveCard.solvableQuestion.answer_spec.unit}`
                            : ""}
                        </strong>
                      </p>
                    )}
                    {solveModalityNote && (
                      <p className="font-mono text-[11px] opacity-80">
                        FSRS: {solveModalityNote}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Round Recap List */}
          <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Method Contrast Recap
            </h4>
            {round.cards.map((card) => {
              const r = results[card.id];
              const right = card.choices.find((c) => c.isCorrect);
              const topic = topicById.get(card.topicId);
              return (
                <div
                  key={card.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs dark:border-slate-700 dark:bg-slate-800/60"
                >
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`font-extrabold ${
                          r?.correct
                            ? "text-emerald-700 dark:text-emerald-400"
                            : "text-rose-700 dark:text-rose-400"
                        }`}
                      >
                        {r?.correct ? "✓" : "✗"} {card.categoryBadge}
                      </span>
                      <span className="font-bold text-slate-900 dark:text-slate-100">
                        → {right?.label}
                      </span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300">
                      {card.confusableContrastNote}
                    </p>
                  </div>
                  {topic && onPracticeTopic && (
                    <button
                      type="button"
                      onClick={() => onPracticeTopic(topic)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200"
                    >
                      Practice
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* ACTIVE RAPID TRIAGE CARD */
        currentCard && (
          <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-lg bg-amber-100 px-2.5 py-1 text-xs font-extrabold text-amber-900 dark:bg-amber-500/20 dark:text-amber-200">
                  Card {currentCard.cardNumber} / {round.cards.length}
                </span>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  {currentCard.categoryBadge}
                </span>
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Y{currentCard.yearGroup}
                </span>
              </div>
              <span className="text-xs font-semibold text-slate-400 dark:text-slate-500">
                No calculator needed — just pick the tool!
              </span>
            </div>

            {/* Prompt Card */}
            <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-950/60">
              <p className="text-base font-bold leading-snug text-slate-900 dark:text-slate-100 sm:text-lg">
                <RichMathText text={currentCard.prompt} />
              </p>
              {currentCard.diagramSpec && (
                <div className="pt-1">
                  <GeometryDiagram spec={currentCard.diagramSpec} />
                </div>
              )}
            </div>

            {/* 2x2 Big Touch-Friendly Tool Buttons */}
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Which method / formula cracks this?
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                {currentCard.choices.map((choice) => {
                  const isPicked = currentResult?.choiceId === choice.id;
                  const revealed = Boolean(currentResult);
                  let style =
                    "border-slate-200 bg-white text-slate-900 hover:border-indigo-400 hover:bg-indigo-50/40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-indigo-400 dark:hover:bg-indigo-950/30";
                  if (revealed) {
                    if (choice.isCorrect) {
                      style =
                        "border-emerald-500 bg-emerald-50 text-emerald-950 ring-2 ring-emerald-300 dark:border-emerald-400 dark:bg-emerald-950/50 dark:text-emerald-100 dark:ring-emerald-500/30";
                    } else if (isPicked) {
                      style =
                        "border-rose-500 bg-rose-50 text-rose-950 dark:border-rose-400 dark:bg-rose-950/50 dark:text-rose-100";
                    } else {
                      style =
                        "border-slate-200 bg-slate-50 text-slate-400 opacity-60 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-500";
                    }
                  }

                  return (
                    <button
                      key={choice.id}
                      type="button"
                      disabled={revealed}
                      onClick={() => handlePickTool(choice)}
                      className={`flex flex-col items-start justify-between rounded-2xl border-2 p-4 text-left transition active:scale-[0.99] ${style}`}
                    >
                      <span className="text-sm font-extrabold leading-snug">
                        {choice.label}
                      </span>
                      {choice.formulaHint && (
                        <span className="mt-1 rounded-md bg-slate-100/90 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-600 dark:bg-slate-800/90 dark:text-slate-300">
                          {choice.formulaHint}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Instant Feedback & Confusable Contrast Banner */}
            {currentResult && (
              <div
                className={`space-y-3 rounded-2xl border p-4 ${
                  currentResult.correct
                    ? "border-emerald-300 bg-emerald-50/80 dark:border-emerald-500/40 dark:bg-emerald-950/35"
                    : "border-rose-300 bg-rose-50/80 dark:border-rose-500/40 dark:bg-rose-950/35"
                }`}
              >
                <div className="flex items-start gap-2.5 text-xs">
                  {currentResult.correct ? (
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
                  )}
                  <div className="space-y-1">
                    <p className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                      {currentResult.correct
                        ? `Right tool! (${(currentResult.timeMs / 1000).toFixed(1)}s)`
                        : "Classic mix-up — here's why:"}
                    </p>
                    {!currentResult.correct && (
                      <p className="font-medium text-rose-900 dark:text-rose-200">
                        {currentResult.trapReason}
                      </p>
                    )}
                    <p className="text-slate-700 dark:text-slate-200">
                      <strong>Why it cracks it:</strong> {currentCard.whyItCracksIt}
                    </p>
                  </div>
                </div>

                {/* Confusable_with Contrast Callout */}
                <div className="flex items-start gap-2 rounded-xl border border-indigo-200 bg-white/90 p-3 text-xs dark:border-indigo-500/30 dark:bg-slate-900/90">
                  <Compass className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                  <div>
                    <p className="font-bold text-indigo-900 dark:text-indigo-200">
                      Confusable Contrast:{" "}
                      {currentCard.confusableTopicTitles.length > 0
                        ? currentCard.confusableTopicTitles.slice(0, 2).join(" • ")
                        : currentCard.topicTitle}
                    </p>
                    <p className="mt-0.5 text-slate-600 dark:text-slate-300">
                      {currentCard.confusableContrastNote}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-end">
                  <button
                    type="button"
                    onClick={handleNextCard}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-indigo-700"
                  >
                    {activeIdx < round.cards.length - 1 ? (
                      <>
                        Next Prompt ({activeIdx + 2}/{round.cards.length})
                        <ArrowRight className="h-3.5 w-3.5" />
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-3.5 w-3.5" />
                        Finish Round &amp; Unlock Solve Bonus
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        )
      )}
    </div>
  );
}

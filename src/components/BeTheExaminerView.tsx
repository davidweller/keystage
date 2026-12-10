"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Bot,
  Check,
  CheckCircle2,
  Clock,
  FileCheck2,
  PenLine,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Trophy,
  X,
  XCircle,
} from "lucide-react";
import type {
  ActivityType,
  ConfidenceLevel,
  GeneratedQuestion,
  ReviewStateRecord,
} from "@/lib/types";
import type { DemoTopic } from "@/lib/demo-data";
import { GeometryDiagram } from "./GeometryDiagram";
import { RichMathText } from "./RichMathText";
import {
  buildExaminerPaper,
  evaluateExaminerMark,
  summarizeExaminerPaper,
  type ExaminerMarkEvaluation,
  type ExaminerPaperItem,
  type ExaminerSubjectFilter,
  type ExaminerYearFilter,
} from "@/lib/learning/be-the-examiner";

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

const SUBJECT_OPTIONS: Array<{ id: ExaminerSubjectFilter; label: string }> = [
  { id: "mixed", label: "Mixed (Maths, Sci & CS)" },
  { id: "ks3-maths", label: "Maths" },
  { id: "ks3-science", label: "Science" },
  { id: "ks3-computing", label: "Computing" },
];

function formatElapsed(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export function BeTheExaminerView({
  topics,
  reviewStates,
  onAttemptComplete,
  onPracticeTopic,
}: Props) {
  const [subjectFilter, setSubjectFilter] =
    useState<ExaminerSubjectFilter>("mixed");
  const [yearFilter, setYearFilter] = useState<ExaminerYearFilter>("all");
  const [unlockedOnly, setUnlockedOnly] = useState(false);
  const [seed, setSeed] = useState(1);

  const paper = useMemo(
    () =>
      buildExaminerPaper({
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
  const [awaitingReason, setAwaitingReason] = useState(false);
  const [evaluations, setEvaluations] = useState<
    Record<string, ExaminerMarkEvaluation>
  >({});
  const [modalityNotes, setModalityNotes] = useState<Record<string, string>>({});
  const [questionStartedAt, setQuestionStartedAt] = useState<number>(() =>
    Date.now()
  );
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [showReport, setShowReport] = useState(false);
  const [papersMarkedSession, setPapersMarkedSession] = useState(0);

  const markedCount = Object.keys(evaluations).length;
  const isPaperComplete =
    paper.items.length > 0 && markedCount === paper.items.length;

  // Non-punitive pace timer while marking Glitch's paper
  useEffect(() => {
    if (isPaperComplete || showReport) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [isPaperComplete, showReport]);

  const currentItem: ExaminerPaperItem | undefined = paper.items[activeIdx];
  const currentEval = currentItem ? evaluations[currentItem.id] : undefined;
  const topicById = useMemo(
    () => new Map(topics.map((t) => [t.id, t])),
    [topics]
  );

  function resetPaper(nextSeed?: number) {
    if (typeof nextSeed === "number") setSeed(nextSeed);
    setActiveIdx(0);
    setAwaitingReason(false);
    setEvaluations({});
    setModalityNotes({});
    setQuestionStartedAt(Date.now());
    setElapsedSeconds(0);
    setShowReport(false);
  }

  function finalizeItemMark(
    item: ExaminerPaperItem,
    verdict: "correct" | "flawed",
    selectedReasonId?: string | null
  ) {
    const evaluation = evaluateExaminerMark({
      item,
      verdict,
      selectedReasonId,
    });
    const timeTakenMs = Math.max(1_500, Date.now() - questionStartedAt);

    const fb = onAttemptComplete({
      topicId: item.topicId,
      question: item.question,
      activityType: "be_the_examiner",
      answerGiven:
        verdict === "correct"
          ? "examiner:green_tick"
          : `examiner:red_cross:${selectedReasonId ?? "no_reason"}`,
      correct: evaluation.fsrsCorrect,
      hintsUsed: evaluation.fsrsHintsUsed,
      confidence: evaluation.marksAwarded === 1 ? "high" : "medium",
      timeTakenMs,
      misconceptionTag: evaluation.misconceptionTag,
    });

    const nextEvals = { ...evaluations, [item.id]: evaluation };
    setEvaluations(nextEvals);
    setModalityNotes((prev) => ({ ...prev, [item.id]: fb.modalityNote }));
    setAwaitingReason(false);

    if (Object.keys(nextEvals).length === paper.items.length) {
      setPapersMarkedSession((c) => c + 1);
    }
  }

  function handleGreenPen() {
    if (!currentItem || currentEval) return;
    finalizeItemMark(currentItem, "correct", null);
  }

  function handleRedPen() {
    if (!currentItem || currentEval) return;
    if (currentItem.glitchIsCorrect) {
      // Glitch was actually right — no flaw reason choices needed; evaluate immediately
      finalizeItemMark(currentItem, "flawed", null);
      return;
    }
    // Glitch made a real trap! Ask her WHY it lost marks for full Good/Easy credit
    setAwaitingReason(true);
  }

  function handleSelectReason(reasonId: string) {
    if (!currentItem || currentEval) return;
    finalizeItemMark(currentItem, "flawed", reasonId);
  }

  function handleNextQuestion() {
    if (activeIdx < paper.items.length - 1) {
      setActiveIdx((i) => i + 1);
      setAwaitingReason(false);
      setQuestionStartedAt(Date.now());
    } else {
      setShowReport(true);
    }
  }

  const summary = useMemo(
    () => summarizeExaminerPaper(paper, evaluations),
    [paper, evaluations]
  );

  return (
    <div className="space-y-5">
      {/* Header & Filter Strip */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
              <PenLine className="h-3.5 w-3.5" />
              <span>Be the Examiner • Mark Glitch&apos;s Paper</span>
            </div>
            <h2 className="text-xl font-extrabold text-slate-900 dark:text-slate-100">
              Grab your Green &amp; Red Pen
            </h2>
            <p className="max-w-2xl text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              Cheeky bot <strong>Glitch</strong> just sat a 5-question KS3 mini-paper. Some
              answers are spotless; others fall into classic KS3 traps. Mark each script and
              explain why any wrong answer lost marks for{" "}
              <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                full Good/Easy FSRS credit
              </span>
              !
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
              <Clock className="h-3.5 w-3.5 text-indigo-500" />
              <span className="font-mono tabular-nums">
                {formatElapsed(elapsedSeconds)}
              </span>
              <span className="text-[10px] text-slate-400">/ ~3:00</span>
            </div>
            {papersMarkedSession > 0 && (
              <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-100 px-3 py-1.5 text-xs font-bold text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300">
                <Trophy className="h-3.5 w-3.5" />
                {papersMarkedSession} paper{papersMarkedSession === 1 ? "" : "s"} marked
              </span>
            )}
            <button
              type="button"
              onClick={() => resetPaper(seed + 1)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              New Paper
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
                  resetPaper(seed + 1);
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
                  resetPaper(seed + 1);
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
                resetPaper(seed + 1);
              }}
              className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            Unlocked topics only
          </label>
        </div>
      </div>

      {/* Progress Strip (Q1–Q5 Exam Paper Tabs) */}
      <div className="grid grid-cols-5 gap-2">
        {paper.items.map((item, idx) => {
          const ev = evaluations[item.id];
          const isActive = !showReport && idx === activeIdx;
          let pillStyle =
            "border-slate-200 bg-white text-slate-600 hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300";
          if (ev) {
            if (ev.marksAwarded === 1) {
              pillStyle =
                "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-950/40 dark:text-emerald-200";
            } else if (ev.marksAwarded === 0.5) {
              pillStyle =
                "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-500/40 dark:bg-amber-950/40 dark:text-amber-200";
            } else {
              pillStyle =
                "border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-500/40 dark:bg-rose-950/40 dark:text-rose-200";
            }
          }
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setShowReport(false);
                setActiveIdx(idx);
                setAwaitingReason(false);
                setQuestionStartedAt(Date.now());
              }}
              className={`flex flex-col items-center justify-center rounded-xl border px-2 py-2.5 text-center transition ${pillStyle} ${
                isActive ? "ring-2 ring-indigo-500 ring-offset-1 dark:ring-offset-slate-950" : ""
              }`}
            >
              <span className="text-[11px] font-extrabold uppercase tracking-wide">
                Q{item.questionNumber}
              </span>
              <span className="mt-0.5 text-[10px] font-semibold opacity-80">
                {ev
                  ? ev.marksAwarded === 1
                    ? "✓ 1/1"
                    : ev.marksAwarded === 0.5
                      ? "~ ½/1"
                      : "✗ 0/1"
                  : item.subjectName}
              </span>
            </button>
          );
        })}
      </div>

      {/* FINAL EXAMINER REPORT CARD */}
      {showReport ? (
        <div className="space-y-4 rounded-2xl border border-indigo-200 bg-white p-6 shadow-xs dark:border-indigo-500/30 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-xs">
                <FileCheck2 className="h-6 w-6" />
              </div>
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                  Examiner Report Card • {paper.paperCode}
                </span>
                <h3 className="text-xl font-extrabold text-slate-900 dark:text-slate-100">
                  {summary.rankTitle} — {summary.totalMarks} / {summary.maxMarks} marks ({summary.percent}%)
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {summary.rankSubtitle}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => resetPaper(seed + 1)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700"
            >
              <RefreshCw className="h-4 w-4" />
              Mark Another Paper
            </button>
          </div>

          {/* Glitch's Reaction */}
          <div className="flex items-start gap-3 rounded-xl border border-violet-200 bg-violet-50/70 p-3.5 dark:border-violet-500/30 dark:bg-violet-950/35">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-600 text-white">
              <Bot className="h-5 w-5" />
            </div>
            <div className="text-xs">
              <p className="font-bold text-violet-900 dark:text-violet-200">
                Glitch-Bot 3000 says:
              </p>
              <p className="mt-0.5 italic text-violet-800 dark:text-violet-300">
                &ldquo;{summary.glitchClosingQuote}&rdquo;
              </p>
            </div>
          </div>

          {/* Stats Grid */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl bg-slate-50 p-3 text-center dark:bg-slate-800/80">
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Traps Caught &amp; Explained
              </p>
              <p className="mt-0.5 text-lg font-extrabold text-emerald-700 dark:text-emerald-400">
                {summary.trapsCaughtAndExplained} / {summary.trapsTotal}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 text-center dark:bg-slate-800/80">
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Spotted (Reason Missed)
              </p>
              <p className="mt-0.5 text-lg font-extrabold text-amber-600 dark:text-amber-400">
                {summary.trapsSpottedOnly}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 text-center dark:bg-slate-800/80">
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Good Answers Confirmed
              </p>
              <p className="mt-0.5 text-lg font-extrabold text-sky-700 dark:text-sky-400">
                {summary.correctConfirmed} / {paper.correctCount}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 text-center dark:bg-slate-800/80">
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Marking Time
              </p>
              <p className="mt-0.5 font-mono text-lg font-extrabold text-slate-900 dark:text-slate-100">
                {formatElapsed(elapsedSeconds)}
              </p>
            </div>
          </div>

          {/* Per-question Breakdown */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Paper Breakdown
            </h4>
            {paper.items.map((item) => {
              const ev = evaluations[item.id];
              const topic = topicById.get(item.topicId);
              return (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs dark:border-slate-700 dark:bg-slate-800/60"
                >
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-extrabold text-slate-900 dark:text-slate-100">
                        Q{item.questionNumber}. {item.topicTitle}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          item.glitchIsCorrect
                            ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300"
                            : "bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300"
                        }`}
                      >
                        {item.glitchIsCorrect ? "Glitch was Right" : "Glitch's Trap"}
                      </span>
                      {ev && (
                        <span className="font-mono text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
                          Examiner: {ev.marksAwarded}/1
                        </span>
                      )}
                    </div>
                    <p className="text-slate-600 dark:text-slate-300">
                      {item.glitchIsCorrect
                        ? `Correct answer: ${item.correctFinalAnswer}`
                        : `Glitch wrote ${item.glitchFinalAnswer} (real answer: ${item.correctFinalAnswer}) — ${item.trueFlawReason}`}
                    </p>
                  </div>
                  {topic && onPracticeTopic && (
                    <button
                      type="button"
                      onClick={() => onPracticeTopic(topic)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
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
        /* ACTIVE EXAM SCRIPT CARD */
        currentItem && (
          <div className="overflow-hidden rounded-2xl border-2 border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
            {/* Exam Script Header Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-slate-300 bg-amber-50/70 px-5 py-3 dark:border-slate-700 dark:bg-slate-800/80">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-lg bg-slate-900 px-2.5 py-1 font-mono text-xs font-extrabold text-white dark:bg-indigo-600">
                  Question {currentItem.questionNumber} of {paper.items.length}
                </span>
                <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-slate-700 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-200 dark:ring-slate-700">
                  {currentItem.subjectName} • Y{currentItem.yearGroup}
                </span>
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {currentItem.topicTitle}
                </span>
              </div>
              <span className="font-mono text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Candidate: GLITCH-BOT 3000 • {paper.paperCode}
              </span>
            </div>

            <div className="space-y-5 p-5">
              {/* The Original Exam Question */}
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60">
                <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <span>Exam Question</span>
                  <span>
                    {currentItem.question.command_word} • {currentItem.question.mark_value}{" "}
                    mark{currentItem.question.mark_value === 1 ? "" : "s"}
                  </span>
                </div>
                <p className="text-base font-bold leading-snug text-slate-900 dark:text-slate-100">
                  <RichMathText text={currentItem.question.prompt_markdown} />
                </p>
                {currentItem.question.diagram_spec && (
                  <div className="pt-1">
                    <GeometryDiagram spec={currentItem.question.diagram_spec} />
                  </div>
                )}
              </div>

              {/* Glitch's Submitted Script */}
              <div className="relative space-y-3 rounded-2xl border-2 border-violet-200 bg-violet-50/35 p-4 dark:border-violet-500/35 dark:bg-violet-950/20">
                {/* Ink Stamp Overlay once marked */}
                {currentEval && (
                  <div
                    className={`pointer-events-none absolute right-4 top-3 rotate-[-6deg] rounded-xl border-2 px-3 py-1 text-xs font-black uppercase tracking-wider shadow-xs ${
                      currentEval.marksAwarded === 1
                        ? "border-emerald-600 bg-emerald-50/95 text-emerald-700 dark:border-emerald-400 dark:bg-emerald-950/90 dark:text-emerald-300"
                        : currentEval.marksAwarded === 0.5
                          ? "border-amber-500 bg-amber-50/95 text-amber-800 dark:border-amber-400 dark:bg-amber-950/90 dark:text-amber-300"
                          : "border-rose-600 bg-rose-50/95 text-rose-700 dark:border-rose-400 dark:bg-rose-950/90 dark:text-rose-300"
                    }`}
                  >
                    {currentEval.marksAwarded === 1
                      ? "✓ EXAMINER 1/1"
                      : currentEval.marksAwarded === 0.5
                        ? "~ HALF MARK ½/1"
                        : "✗ MISSED 0/1"}
                  </div>
                )}

                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-violet-600 text-white">
                    <Bot className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs font-extrabold text-violet-900 dark:text-violet-200">
                      Glitch&apos;s Working
                    </p>
                    <p className="text-[11px] italic text-violet-700 dark:text-violet-300">
                      &ldquo;{currentItem.glitchQuip}&rdquo;
                    </p>
                  </div>
                </div>

                {/* Glitch's Step-by-Step Lines */}
                <ol className="space-y-2">
                  {currentItem.glitchSteps.map((step) => {
                    const revealFlaw = Boolean(currentEval) && step.isFlawedStep;
                    return (
                      <li
                        key={step.stepNumber}
                        className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm transition ${
                          revealFlaw
                            ? "border-rose-300 bg-rose-50/90 text-rose-950 dark:border-rose-500/50 dark:bg-rose-950/45 dark:text-rose-100"
                            : "border-slate-200/80 bg-white text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                        }`}
                      >
                        <span
                          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold ${
                            revealFlaw
                              ? "bg-rose-600 text-white"
                              : "bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200"
                          }`}
                        >
                          {step.stepNumber}
                        </span>
                        <span className="leading-relaxed">
                          <RichMathText text={step.text} />
                          {revealFlaw && (
                            <span className="ml-2 inline-flex items-center gap-1 rounded bg-rose-200/80 px-1.5 py-0.5 text-[10px] font-bold text-rose-900 dark:bg-rose-500/30 dark:text-rose-200">
                              <ShieldAlert className="h-3 w-3" />
                              Trap Step
                            </span>
                          )}
                        </span>
                      </li>
                    );
                  })}
                </ol>

                {/* Glitch's Boxed Final Answer */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-dashed border-violet-300 bg-white px-4 py-2.5 dark:border-violet-500/40 dark:bg-slate-900">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Glitch&apos;s Final Answer
                  </span>
                  <span className="font-mono text-lg font-extrabold text-slate-900 dark:text-slate-100">
                    {currentItem.glitchFinalAnswer}
                  </span>
                </div>
              </div>

              {/* MARKING PEN CONTROLS */}
              {!currentEval && !awaitingReason && (
                <div className="space-y-2.5">
                  <p className="text-center text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Pick your Examiner Pen — did Glitch earn the marks?
                  </p>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={handleGreenPen}
                      className="flex items-center justify-center gap-2.5 rounded-2xl border-2 border-emerald-500 bg-emerald-50 px-5 py-4 text-sm font-extrabold text-emerald-900 shadow-2xs transition hover:bg-emerald-100 active:scale-[0.99] dark:border-emerald-500/70 dark:bg-emerald-950/50 dark:text-emerald-200 dark:hover:bg-emerald-900/60"
                    >
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-600 text-white">
                        <Check className="h-5 w-5 stroke-[3]" />
                      </span>
                      <span className="text-left">
                        <span className="block">Green Pen — Award Mark</span>
                        <span className="block text-[11px] font-medium opacity-80">
                          Working &amp; answer are completely right
                        </span>
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={handleRedPen}
                      className="flex items-center justify-center gap-2.5 rounded-2xl border-2 border-rose-500 bg-rose-50 px-5 py-4 text-sm font-extrabold text-rose-900 shadow-2xs transition hover:bg-rose-100 active:scale-[0.99] dark:border-rose-500/70 dark:bg-rose-950/50 dark:text-rose-200 dark:hover:bg-rose-900/60"
                    >
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-rose-600 text-white">
                        <X className="h-5 w-5 stroke-[3]" />
                      </span>
                      <span className="text-left">
                        <span className="block">Red Pen — Deduct Mark</span>
                        <span className="block text-[11px] font-medium opacity-80">
                          Glitch fell into a trap — explain why!
                        </span>
                      </span>
                    </button>
                  </div>
                </div>
              )}

              {/* PHASE 2 (RED PEN): TAP WHY IT LOST MARKS */}
              {!currentEval && awaitingReason && (
                <div className="space-y-3 rounded-2xl border-2 border-rose-300 bg-rose-50/60 p-4 dark:border-rose-500/40 dark:bg-rose-950/30">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-rose-600 text-white">
                        <X className="h-3.5 w-3.5 stroke-[3]" />
                      </span>
                      <p className="text-sm font-extrabold text-rose-950 dark:text-rose-100">
                        Red Pen Selected! Now tap WHY Glitch lost marks:
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAwaitingReason(false)}
                      className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                    >
                      Cancel
                    </button>
                  </div>
                  <p className="text-[11px] text-rose-800/80 dark:text-rose-200/80">
                    Spotting + diagnosing the exact flaw awards full Good/Easy FSRS credit!
                  </p>
                  <div className="grid gap-2">
                    {currentItem.reasonOptions.map((opt, idx) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleSelectReason(opt.id)}
                        className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-white px-3.5 py-3 text-left text-xs font-semibold text-slate-800 transition hover:border-rose-500 hover:bg-rose-50/40 active:scale-[0.99] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-rose-400 dark:hover:bg-rose-950/30"
                      >
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-rose-100 font-mono text-[11px] font-bold text-rose-800 dark:bg-rose-500/20 dark:text-rose-200">
                          {String.fromCharCode(65 + idx)}
                        </span>
                        <span className="leading-snug">{opt.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* MARKED FEEDBACK PANEL */}
              {currentEval && (
                <div
                  className={`space-y-3 rounded-2xl border p-4 ${
                    currentEval.marksAwarded === 1
                      ? "border-emerald-300 bg-emerald-50/80 dark:border-emerald-500/40 dark:bg-emerald-950/35"
                      : currentEval.marksAwarded === 0.5
                        ? "border-amber-300 bg-amber-50/80 dark:border-amber-500/40 dark:bg-amber-950/35"
                        : "border-rose-300 bg-rose-50/80 dark:border-rose-500/40 dark:bg-rose-950/35"
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    {currentEval.marksAwarded === 1 ? (
                      <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    ) : currentEval.marksAwarded === 0.5 ? (
                      <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
                    ) : (
                      <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
                    )}
                    <div className="space-y-1 text-xs">
                      <p className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                        {currentEval.headline}
                      </p>
                      <p className="leading-relaxed text-slate-700 dark:text-slate-200">
                        {currentEval.detail}
                      </p>
                      <p className="italic text-violet-800 dark:text-violet-300">
                        Glitch: &ldquo;{currentEval.glitchReaction}&rdquo;
                      </p>
                      {modalityNotes[currentItem.id] && (
                        <p className="pt-1 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          FSRS: {modalityNotes[currentItem.id]}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Show model worked steps when Glitch made a mistake */}
                  {!currentItem.glitchIsCorrect && (
                    <div className="rounded-xl border border-slate-200 bg-white/90 p-3 text-xs dark:border-slate-700 dark:bg-slate-900/90">
                      <p className="font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                        Model Mark Scheme (Correct Answer: {currentItem.correctFinalAnswer})
                      </p>
                      <ol className="mt-1.5 space-y-1 text-slate-700 dark:text-slate-200">
                        {currentItem.question.worked_solution_steps.map((s) => (
                          <li key={s.step_number}>
                            <strong>Step {s.step_number}:</strong>{" "}
                            <RichMathText text={s.explanation} />
                          </li>
                        ))}
                      </ol>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    {topicById.get(currentItem.topicId) && onPracticeTopic && (
                      <button
                        type="button"
                        onClick={() =>
                          onPracticeTopic(topicById.get(currentItem.topicId)!)
                        }
                        className="text-xs font-semibold text-indigo-700 hover:underline dark:text-indigo-300"
                      >
                        Open {currentItem.topicTitle} in Practice →
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handleNextQuestion}
                      className="ml-auto inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-indigo-700"
                    >
                      {activeIdx < paper.items.length - 1
                        ? `Next Script (Q${activeIdx + 2})`
                        : "See Final Examiner Score"}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )
      )}
    </div>
  );
}

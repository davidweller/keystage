"use client";

import { useMemo, useState } from "react";
import {
  Calculator,
  CheckCircle2,
  ChevronRight,
  Grid3X3,
  RotateCcw,
  Sparkles,
  Trophy,
  XCircle,
} from "lucide-react";
import type {
  ActivityType,
  ConfidenceLevel,
  DifficultyTier,
  GeneratedQuestion,
} from "@/lib/types";
import type { GradeResult } from "@/lib/math/grader";
import type { DemoTopic } from "@/lib/demo-data";
import { GeometryDiagram } from "./GeometryDiagram";
import { formatMathDisplay } from "@/lib/math/display";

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
}

const POINT_ROWS: Array<{ points: number; tier: DifficultyTier }> = [
  { points: 100, tier: 1 },
  { points: 200, tier: 1 },
  { points: 300, tier: 2 },
  { points: 400, tier: 2 },
  { points: 500, tier: 3 },
];

type TileOutcome = "correct" | "incorrect";

interface ActiveTile {
  key: string;
  topic: DemoTopic;
  points: number;
  tier: DifficultyTier;
  question: GeneratedQuestion;
  startedAt: number;
}

function shortColTitle(title: string): string {
  const clean = title.replace(/\s*\([^)]*\)/g, "").trim();
  if (clean.length <= 22) return clean;
  return `${clean.slice(0, 20).trim()}…`;
}

export function JeopardyBoardView({ topics, onAttemptComplete }: Props) {
  const [boardSubject, setBoardSubject] = useState<
    "ks3-maths" | "ks3-science" | "ks3-computing"
  >("ks3-maths");

  const playableTopics = useMemo(() => {
    const subTopics = topics.filter(
      (t) => t.subject_slug === boardSubject && Boolean(t.template_id)
    );
    // Prefer unlocked Year 8 + key Year 7 topics for a balanced 5-column board
    const unlocked = subTopics.filter((t) => t.unlock_state === "unlocked");
    const pool = unlocked.length >= 5 ? unlocked : subTopics;
    // Deduplicate by template_id so each column tests a distinct skill!
    const seenTemplates = new Set<string>();
    const chosen: DemoTopic[] = [];
    for (const t of pool) {
      if (t.template_id && !seenTemplates.has(t.template_id)) {
        seenTemplates.add(t.template_id);
        chosen.push(t);
      }
      if (chosen.length === 5) break;
    }
    return chosen;
  }, [topics, boardSubject]);

  const [boardSeed, setBoardSeed] = useState(1);
  const [completed, setCompleted] = useState<Record<string, TileOutcome>>({});
  const [score, setScore] = useState(0);
  const [activeTile, setActiveTile] = useState<ActiveTile | null>(null);
  const [loadingTileKey, setLoadingTileKey] = useState<string | null>(null);
  const [answer, setAnswer] = useState("");
  const [grade, setGrade] = useState<GradeResult | null>(null);

  const totalTiles = playableTopics.length * POINT_ROWS.length;
  const completedCount = Object.keys(completed).length;

  async function openTile(topic: DemoTopic, points: number, tier: DifficultyTier) {
    const key = `${topic.id}::${points}`;
    if (completed[key] || loadingTileKey) return;
    setLoadingTileKey(key);
    setAnswer("");
    setGrade(null);

    try {
      const seed =
        boardSeed * 10_000 +
        playableTopics.findIndex((t) => t.id === topic.id) * 997 +
        points;
      const res = await fetch("/api/question", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          template_id: topic.template_id,
          difficulty: tier,
          seed,
        }),
      });
      const data = await res.json();
      setActiveTile({
        key,
        topic,
        points,
        tier,
        question: data.question as GeneratedQuestion,
        startedAt: Date.now(),
      });
    } finally {
      setLoadingTileKey(null);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!activeTile || !answer.trim() || (grade && grade.status !== "missing_unit")) {
      return;
    }

    const res = await fetch("/api/grade", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        answer,
        answer_spec: activeTile.question.answer_spec,
        distractors: activeTile.question.distractors_json,
      }),
    });
    const result: GradeResult = await res.json();
    setGrade(result);

    if (result.status === "missing_unit") return;

    const elapsed = Math.max(500, Date.now() - activeTile.startedAt);
    setCompleted((prev) => ({
      ...prev,
      [activeTile.key]: result.correct ? "correct" : "incorrect",
    }));
    if (result.correct) {
      setScore((s) => s + activeTile.points);
    }

    onAttemptComplete({
      topicId: activeTile.topic.id,
      question: activeTile.question,
      activityType: "jeopardy",
      answerGiven: answer,
      correct: result.correct,
      hintsUsed: 0,
      confidence: "medium",
      timeTakenMs: elapsed,
      misconceptionTag: result.misconception_tag,
    });
  }

  function resetBoard() {
    setCompleted({});
    setScore(0);
    setActiveTile(null);
    setGrade(null);
    setAnswer("");
    setBoardSeed((s) => s + 1);
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-indigo-600 dark:text-indigo-400">
            <Grid3X3 className="h-4 w-4" />
            <span>Mixed Review • 5 Topics × 5 Tiers</span>
          </div>
          <h2 className="mt-1 text-lg font-bold text-slate-900 dark:text-slate-100">
            KS3{" "}
            {boardSubject === "ks3-maths"
              ? "Maths"
              : boardSubject === "ks3-science"
                ? "Science"
                : "Computing"}{" "}
            Jeopardy Board
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Pick any topic and point tier. Every unassisted tile feeds straight into your FSRS memory schedule.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-semibold dark:bg-slate-800">
            <button
              type="button"
              onClick={() => {
                setBoardSubject("ks3-maths");
                resetBoard();
              }}
              className={`rounded-lg px-2.5 py-1 transition ${
                boardSubject === "ks3-maths"
                  ? "bg-white text-indigo-700 shadow-2xs dark:bg-slate-700 dark:text-indigo-300"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              Maths
            </button>
            <button
              type="button"
              onClick={() => {
                setBoardSubject("ks3-science");
                resetBoard();
              }}
              className={`rounded-lg px-2.5 py-1 transition ${
                boardSubject === "ks3-science"
                  ? "bg-white text-emerald-700 shadow-2xs dark:bg-slate-700 dark:text-emerald-300"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              Science
            </button>
            <button
              type="button"
              onClick={() => {
                setBoardSubject("ks3-computing");
                resetBoard();
              }}
              className={`rounded-lg px-2.5 py-1 transition ${
                boardSubject === "ks3-computing"
                  ? "bg-white text-sky-700 shadow-2xs dark:bg-slate-700 dark:text-sky-300"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              CS
            </button>
          </div>
          <div className="flex items-center gap-2 rounded-xl bg-amber-50 px-3.5 py-2 text-amber-900 ring-1 ring-amber-200 dark:bg-amber-500/15 dark:text-amber-200 dark:ring-amber-500/30">
            <Trophy className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            <span className="font-mono text-base font-bold">{score} pts</span>
          </div>
          <button
            type="button"
            onClick={resetBoard}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            New Board
          </button>
        </div>
      </div>

      {/* Board Complete Banner */}
      {completedCount === totalTiles && totalTiles > 0 && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-center text-sm font-semibold text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-950/40 dark:text-emerald-200">
          Board Cleared! Final score: <span className="font-mono">{score}</span> pts. Hit &ldquo;New Board&rdquo; for fresh numbers!
        </div>
      )}

      {/* 5x5 Interactive Grid */}
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-slate-900 p-4 shadow-sm dark:border-slate-800">
        <div className="grid min-w-[640px] grid-cols-5 gap-2.5">
          {/* Column Headers */}
          {playableTopics.map((topic) => (
            <div
              key={topic.id}
              className="flex min-h-[60px] flex-col items-center justify-center rounded-xl bg-indigo-950/90 px-2 py-2.5 text-center ring-1 ring-indigo-500/30"
            >
              <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-300">
                Year {topic.year_group}
              </span>
              <span className="mt-0.5 text-xs font-bold leading-tight text-white">
                {shortColTitle(topic.title)}
              </span>
            </div>
          ))}

          {/* Point Rows */}
          {POINT_ROWS.map(({ points, tier }) =>
            playableTopics.map((topic) => {
              const key = `${topic.id}::${points}`;
              const outcome = completed[key];
              const isLoading = loadingTileKey === key;

              return (
                <button
                  key={key}
                  type="button"
                  disabled={Boolean(outcome) || Boolean(loadingTileKey)}
                  onClick={() => openTile(topic, points, tier)}
                  className={`flex h-16 flex-col items-center justify-center rounded-xl font-mono text-lg font-extrabold transition ${
                    outcome === "correct"
                      ? "bg-emerald-900/50 text-emerald-300 ring-1 ring-emerald-500/40"
                      : outcome === "incorrect"
                        ? "bg-rose-950/60 text-rose-300 ring-1 ring-rose-500/30"
                        : "bg-indigo-600/90 text-amber-300 shadow-xs hover:scale-[1.02] hover:bg-indigo-500"
                  }`}
                >
                  {outcome === "correct" ? (
                    <CheckCircle2 className="h-6 w-6" />
                  ) : outcome === "incorrect" ? (
                    <XCircle className="h-6 w-6" />
                  ) : isLoading ? (
                    <span className="text-xs font-sans">...</span>
                  ) : (
                    <>
                      <span>{points}</span>
                      <span className="font-sans text-[10px] font-semibold text-indigo-200/90">
                        Tier {tier}
                      </span>
                    </>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Active Question Modal */}
      {activeTile && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs dark:bg-black/70">
          <div className="max-h-[90vh] w-full max-w-xl space-y-4 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 font-mono text-xs font-bold text-amber-900 dark:bg-amber-500/20 dark:text-amber-300">
                  {activeTile.points} PTS • Tier {activeTile.tier}
                </span>
                <h3 className="mt-1.5 text-base font-bold text-slate-900 dark:text-slate-100">
                  {activeTile.topic.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveTile(null)}
                className="rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                Close
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                <Calculator className="h-3.5 w-3.5" />
                {activeTile.question.calculator_allowed
                  ? "Calculator Allowed"
                  : "Non-Calculator"}
              </span>
            </div>

            <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {activeTile.question.prompt_markdown}
            </p>

            {activeTile.question.diagram_spec && (
              <GeometryDiagram spec={activeTile.question.diagram_spec} />
            )}

            <form onSubmit={handleSubmit} className="flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                autoFocus
                disabled={Boolean(grade && grade.status !== "missing_unit")}
                value={answer}
                onChange={(e) => {
                  setAnswer(e.target.value);
                  if (grade?.status === "missing_unit") setGrade(null);
                }}
                placeholder="Type your answer..."
                className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2.5 font-mono text-base text-slate-900 outline-none placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 disabled:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-indigo-400 dark:focus:ring-indigo-500/20 dark:disabled:bg-slate-800"
              />
              {!grade || grade.status === "missing_unit" ? (
                <button
                  type="submit"
                  disabled={!answer.trim()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-40"
                >
                  Lock In
                  <ChevronRight className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setActiveTile(null)}
                  className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500"
                >
                  Back to Board
                </button>
              )}
            </form>

            {grade && (
              <div
                className={`space-y-2 rounded-xl border p-4 text-sm ${
                  grade.correct
                    ? "border-emerald-200 bg-emerald-50 text-emerald-950 dark:border-emerald-500/30 dark:bg-emerald-950/40 dark:text-emerald-200"
                    : grade.status === "missing_unit"
                      ? "border-amber-200 bg-amber-50 text-amber-950 dark:border-amber-500/30 dark:bg-amber-950/40 dark:text-amber-200"
                      : "border-rose-200 bg-rose-50 text-rose-950 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-200"
                }`}
              >
                <div className="flex items-center gap-2 font-semibold">
                  {grade.correct ? (
                    <Sparkles className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <XCircle className="h-5 w-5 text-rose-600 dark:text-rose-400" />
                  )}
                  <span>
                    {grade.correct
                      ? `+${activeTile.points} points! ${grade.feedback}`
                      : grade.feedback}
                  </span>
                </div>
                {!grade.correct && grade.status !== "missing_unit" && (
                  <p className="text-xs text-slate-700 dark:text-slate-300">
                    Expected:{" "}
                    <span className="font-mono font-bold text-emerald-800 dark:text-emerald-300">
                      {formatMathDisplay(
                        activeTile.question.answer_spec.expected_latex,
                        activeTile.question.answer_spec.unit
                      )}
                    </span>
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import { useMemo, useState } from "react";
import {
  Award,
  Calculator,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Play,
  RotateCcw,
  Sparkles,
  XCircle,
} from "lucide-react";
import type { DifficultyTier, GeneratedQuestion, YearGroup } from "@/lib/types";
import type { GradeResult } from "@/lib/math/grader";
import type { DemoTopic } from "@/lib/demo-data";
import { GeometryDiagram } from "./GeometryDiagram";
import { formatMathDisplay } from "@/lib/math/display";

interface Props {
  topics: DemoTopic[];
  onPracticeTopic: (topic: DemoTopic) => void;
  onQuizComplete?: (summary: {
    totalQuestions: number;
    correctCount: number;
    topicIds: string[];
  }) => void;
}

interface QuizItem {
  topic: DemoTopic;
  question: GeneratedQuestion;
}

interface QuizResponse {
  item: QuizItem;
  answerGiven: string;
  grade: GradeResult;
}

export function MiniQuizView({
  topics,
  onPracticeTopic,
  onQuizComplete,
}: Props) {
  const [quizSubject, setQuizSubject] = useState<
    "ks3-maths" | "ks3-science" | "ks3-computing"
  >("ks3-maths");

  const playableTopics = useMemo(
    () =>
      topics
        .filter((t) => t.subject_slug === quizSubject && Boolean(t.template_id))
        .sort((a, b) => a.year_group - b.year_group || a.order_index - b.order_index),
    [topics, quizSubject]
  );

  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    topics
      .filter((t) => t.subject_slug === "ks3-maths" && Boolean(t.template_id) && t.year_group === 8)
      .slice(0, 3)
      .map((t) => t.id)
  );

  function handleSubjectSwitch(
    nextSub: "ks3-maths" | "ks3-science" | "ks3-computing"
  ) {
    setQuizSubject(nextSub);
    const defaults = topics
      .filter((t) => t.subject_slug === nextSub && Boolean(t.template_id))
      .slice(0, 3)
      .map((t) => t.id);
    setSelectedIds(defaults);
  }
  const [questionCount, setQuestionCount] = useState<6 | 8 | 10>(8);
  const [difficultyChoice, setDifficultyChoice] = useState<"mixed" | DifficultyTier>(
    "mixed"
  );

  const [stage, setStage] = useState<"setup" | "running" | "summary">("setup");
  const [loading, setLoading] = useState(false);
  const [quizItems, setQuizItems] = useState<QuizItem[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answer, setAnswer] = useState("");
  const [currentGrade, setCurrentGrade] = useState<GradeResult | null>(null);
  const [responses, setResponses] = useState<QuizResponse[]>([]);

  function toggleTopic(id: string) {
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 4) return prev;
      return [...prev, id];
    });
  }

  async function startQuiz() {
    const chosenTopics = playableTopics.filter((t) =>
      selectedIds.includes(t.id)
    );
    if (chosenTopics.length < 2) return;

    setLoading(true);
    try {
      const baseSeed = Math.floor(Math.random() * 900_000) + 10_000;
      const items = await Promise.all(
        Array.from({ length: questionCount }, async (_, i) => {
          const topic = chosenTopics[i % chosenTopics.length];
          const tier: DifficultyTier =
            difficultyChoice === "mixed"
              ? (([1, 2, 2, 3][i % 4] ?? 2) as DifficultyTier)
              : difficultyChoice;
          const res = await fetch("/api/question", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              template_id: topic.template_id,
              difficulty: tier,
              seed: baseSeed + i * 251,
            }),
          });
          const data = await res.json();
          return { topic, question: data.question as GeneratedQuestion };
        })
      );

      setQuizItems(items);
      setCurrentIdx(0);
      setAnswer("");
      setCurrentGrade(null);
      setResponses([]);
      setStage("running");
    } finally {
      setLoading(false);
    }
  }

  async function handleCheck(e: React.FormEvent) {
    e.preventDefault();
    const item = quizItems[currentIdx];
    if (!item || !answer.trim() || currentGrade) return;

    const res = await fetch("/api/grade", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        answer,
        answer_spec: item.question.answer_spec,
        distractors: item.question.distractors_json,
      }),
    });
    const grade: GradeResult = await res.json();
    if (grade.status === "missing_unit") {
      setCurrentGrade(grade);
      return;
    }
    setCurrentGrade(grade);
    setResponses((prev) => [...prev, { item, answerGiven: answer, grade }]);
  }

  function handleNext() {
    if (currentIdx + 1 >= quizItems.length) {
      setStage("summary");
      const correctCount = responses.filter((r) => r.grade.correct).length;
      onQuizComplete?.({
        totalQuestions: quizItems.length,
        correctCount,
        topicIds: selectedIds,
      });
      return;
    }
    setCurrentIdx((i) => i + 1);
    setAnswer("");
    setCurrentGrade(null);
  }

  // Per-topic summary breakdown
  const topicBreakdown = useMemo(() => {
    const map = new Map<string, { topic: DemoTopic; correct: number; total: number }>();
    for (const r of responses) {
      const entry = map.get(r.item.topic.id) ?? {
        topic: r.item.topic,
        correct: 0,
        total: 0,
      };
      entry.total += 1;
      if (r.grade.correct) entry.correct += 1;
      map.set(r.item.topic.id, entry);
    }
    return [...map.values()].sort(
      (a, b) => a.correct / a.total - b.correct / b.total
    );
  }, [responses]);

  if (stage === "setup") {
    return (
      <div className="space-y-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-indigo-600 dark:text-indigo-400">
                <ClipboardCheck className="h-4 w-4" />
                <span>Practice for a Test • Queue-Safe</span>
              </div>
              <h2 className="mt-1 text-lg font-bold text-slate-900 dark:text-slate-100">
                Mixed Mini-Quiz Builder
              </h2>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                Pick{" "}
                <strong>
                  2 to 4 KS3{" "}
                  {quizSubject === "ks3-maths"
                    ? "Maths"
                    : quizSubject === "ks3-science"
                      ? "Science"
                      : "Computing"}{" "}
                  topics
                </strong>{" "}
                for a mixed interleaved quiz. Great before a class test—never disrupts your daily FSRS review queue.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-semibold dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => handleSubjectSwitch("ks3-maths")}
                  className={`rounded-lg px-2.5 py-1 transition ${
                    quizSubject === "ks3-maths"
                      ? "bg-white text-indigo-700 shadow-2xs dark:bg-slate-700 dark:text-indigo-300"
                      : "text-slate-600 dark:text-slate-400"
                  }`}
                >
                  Maths
                </button>
                <button
                  type="button"
                  onClick={() => handleSubjectSwitch("ks3-science")}
                  className={`rounded-lg px-2.5 py-1 transition ${
                    quizSubject === "ks3-science"
                      ? "bg-white text-emerald-700 shadow-2xs dark:bg-slate-700 dark:text-emerald-300"
                      : "text-slate-600 dark:text-slate-400"
                  }`}
                >
                  Science
                </button>
                <button
                  type="button"
                  onClick={() => handleSubjectSwitch("ks3-computing")}
                  className={`rounded-lg px-2.5 py-1 transition ${
                    quizSubject === "ks3-computing"
                      ? "bg-white text-sky-700 shadow-2xs dark:bg-slate-700 dark:text-sky-300"
                      : "text-slate-600 dark:text-slate-400"
                  }`}
                >
                  CS
                </button>
              </div>
              <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
                {selectedIds.length} / 4 selected
              </span>
            </div>
          </div>

          {/* Quiz Length & Difficulty Controls */}
          <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-4 text-xs dark:border-slate-800">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-600 dark:text-slate-300">Questions:</span>
              {([6, 8, 10] as const).map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setQuestionCount(n)}
                  className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                    questionCount === n
                      ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-600 dark:text-slate-300">Difficulty:</span>
              {(
                [
                  { id: "mixed", label: "Mixed (1–3)" },
                  { id: 1, label: "Core (T1)" },
                  { id: 2, label: "Standard (T2)" },
                  { id: 3, label: "Stretch (T3)" },
                ] as const
              ).map((opt) => (
                <button
                  key={String(opt.id)}
                  type="button"
                  onClick={() => setDifficultyChoice(opt.id)}
                  className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                    difficultyChoice === opt.id
                      ? "bg-indigo-600 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Topic Selection Grid by Year */}
          <div className="mt-5 grid gap-4 md:grid-cols-3">
            {([7, 8, 9] as YearGroup[]).map((year) => {
              const yearTopics = playableTopics.filter(
                (t) => t.year_group === year
              );
              return (
                <div key={year} className="space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Year {year} ({yearTopics.length} live)
                  </h3>
                  <div className="space-y-1.5">
                    {yearTopics.map((t) => {
                      const picked = selectedIds.includes(t.id);
                      const disabled = !picked && selectedIds.length >= 4;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          disabled={disabled}
                          onClick={() => toggleTopic(t.id)}
                          className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-xs font-semibold transition ${
                            picked
                              ? "border-indigo-500 bg-indigo-50 text-indigo-800 dark:border-indigo-400 dark:bg-indigo-500/20 dark:text-indigo-200"
                              : disabled
                                ? "border-slate-100 bg-slate-50 text-slate-400 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-600"
                                : "border-slate-200 bg-white text-slate-700 hover:border-indigo-300 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:border-indigo-400"
                          }`}
                        >
                          <span className="pr-2">{t.title}</span>
                          {picked && (
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {selectedIds.length < 2
                ? "Select at least 2 topics to build an interleaved quiz."
                : `Ready to generate ${questionCount} verified questions across ${selectedIds.length} topics.`}
            </p>
            <button
              type="button"
              disabled={selectedIds.length < 2 || loading}
              onClick={startQuiz}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-40"
            >
              <Play className="h-4 w-4" />
              {loading ? "Building Quiz..." : `Start ${questionCount}-Question Quiz`}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (stage === "summary") {
    const total = responses.length;
    const correct = responses.filter((r) => r.grade.correct).length;
    const pct = total > 0 ? Math.round((correct / total) * 100) : 0;

    return (
      <div className="space-y-5">
        <div className="rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50 via-white to-sky-50 p-6 text-center shadow-xs dark:border-indigo-500/30 dark:from-indigo-950/50 dark:via-slate-900 dark:to-sky-950/40">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-indigo-600 text-white">
            <Award className="h-6 w-6" />
          </div>
          <h2 className="mt-3 text-xl font-bold text-slate-900 dark:text-slate-100">
            Mini-Quiz Complete: {correct} / {total} ({pct}%)
          </h2>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
            Your daily FSRS schedule was left untouched. Use the breakdown below to target any rusty spots!
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => setStage("setup")}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Build Another Quiz
            </button>
          </div>
        </div>

        {/* Per-Topic Breakdown */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Per-Topic Readiness Breakdown
          </h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {topicBreakdown.map(({ topic, correct: c, total: t }) => {
              const ratio = c / t;
              return (
                <div
                  key={topic.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5 dark:border-slate-700 dark:bg-slate-800/50"
                >
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {topic.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {c} / {t} correct ({Math.round(ratio * 100)}%)
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onPracticeTopic(topic)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                      ratio < 0.75
                        ? "bg-amber-500 text-white hover:bg-amber-600"
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-200 dark:hover:bg-slate-600"
                    }`}
                  >
                    {ratio < 0.75 ? "Practise This" : "Review"}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Full Question Review */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Answer Review</h3>
          <div className="mt-3 space-y-2.5">
            {responses.map((r, i) => (
              <div
                key={i}
                className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-xs dark:border-slate-800 dark:bg-slate-800/60"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-bold text-indigo-600 dark:text-indigo-400">
                      Q{i + 1} • {r.item.topic.title}
                    </span>
                    <p className="mt-0.5 font-semibold text-slate-900 dark:text-slate-100">
                      {r.item.question.prompt_markdown}
                    </p>
                  </div>
                  {r.grade.correct ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <XCircle className="h-4 w-4 shrink-0 text-rose-500 dark:text-rose-400" />
                  )}
                </div>
                <p className="mt-1 text-slate-600 dark:text-slate-300">
                  Your answer:{" "}
                  <span className="font-mono font-semibold">{r.answerGiven}</span>
                  {!r.grade.correct && (
                    <>
                      {" "}• Expected:{" "}
                      <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                        {formatMathDisplay(
                          r.item.question.answer_spec.expected_latex,
                          r.item.question.answer_spec.unit
                        )}
                      </span>
                    </>
                  )}
                </p>
                {!r.grade.correct && (
                  <p className="mt-1 text-rose-700 dark:text-rose-400">{r.grade.feedback}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // stage === "running"
  const current = quizItems[currentIdx];
  if (!current) return null;

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span className="font-bold text-indigo-600 dark:text-indigo-400">
            Question {currentIdx + 1} of {quizItems.length} • {current.topic.title}
          </span>
          <button
            type="button"
            onClick={() => setStage("setup")}
            className="font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
          >
            Exit Quiz
          </button>
        </div>
        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div
            className="h-full rounded-full bg-indigo-600 transition-all"
            style={{ width: `${((currentIdx + 1) / quizItems.length) * 100}%` }}
          />
        </div>
      </div>

      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
            <Calculator className="h-3.5 w-3.5" />
            {current.question.calculator_allowed
              ? "Calculator Allowed"
              : "Non-Calculator"}
          </span>
          <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
            Tier {current.question.difficulty}/3 • {current.question.command_word}
          </span>
        </div>

        <p className="text-base font-semibold text-slate-900 sm:text-lg dark:text-slate-100">
          {current.question.prompt_markdown}
        </p>

        {current.question.diagram_spec && (
          <GeometryDiagram spec={current.question.diagram_spec} />
        )}

        <form onSubmit={handleCheck} className="flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            autoFocus
            disabled={Boolean(currentGrade && currentGrade.status !== "missing_unit")}
            value={answer}
            onChange={(e) => {
              setAnswer(e.target.value);
              if (currentGrade?.status === "missing_unit") setCurrentGrade(null);
            }}
            placeholder="Type your answer..."
            className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2.5 font-mono text-base text-slate-900 outline-none placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 disabled:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-indigo-400 dark:focus:ring-indigo-500/20 dark:disabled:bg-slate-800"
          />
          {!currentGrade || currentGrade.status === "missing_unit" ? (
            <button
              type="submit"
              disabled={!answer.trim()}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-40"
            >
              Check
              <ChevronRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500"
            >
              {currentIdx + 1 === quizItems.length ? "See Results" : "Next Question"}
              <ChevronRight className="h-4 w-4" />
            </button>
          )}
        </form>

        {currentGrade && (
          <div
            className={`space-y-2 rounded-xl border p-4 text-sm ${
              currentGrade.correct
                ? "border-emerald-200 bg-emerald-50 text-emerald-950 dark:border-emerald-500/30 dark:bg-emerald-950/40 dark:text-emerald-200"
                : currentGrade.status === "missing_unit"
                  ? "border-amber-200 bg-amber-50 text-amber-950 dark:border-amber-500/30 dark:bg-amber-950/40 dark:text-amber-200"
                  : "border-rose-200 bg-rose-50 text-rose-950 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-200"
            }`}
          >
            <div className="flex items-center gap-2 font-semibold">
              {currentGrade.correct ? (
                <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <Sparkles className="h-5 w-5 text-amber-600 dark:text-amber-400" />
              )}
              <span>{currentGrade.feedback}</span>
            </div>
            {!currentGrade.correct &&
              currentGrade.status !== "missing_unit" &&
              current.question.worked_solution_steps.length > 0 && (
                <div className="space-y-1 rounded-lg bg-white/80 p-3 text-xs text-slate-700 dark:bg-slate-900/80 dark:text-slate-200">
                  <p className="font-semibold text-slate-900 dark:text-slate-100">Worked steps:</p>
                  {current.question.worked_solution_steps.map((s) => (
                    <p key={s.step_number}>
                      {s.step_number}. {s.explanation}
                    </p>
                  ))}
                </div>
              )}
          </div>
        )}
      </div>
    </div>
  );
}

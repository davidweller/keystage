"use client";

import { useEffect, useState } from "react";
import {
  Award,
  BookOpen,
  Calculator,
  CheckCircle2,
  ChevronRight,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import type { DifficultyTier, GeneratedQuestion } from "@/lib/types";
import type { GradeResult } from "@/lib/math/grader";
import type { DemoTopic } from "@/lib/demo-data";
import { GeometryDiagram } from "./GeometryDiagram";

interface Props {
  topic: DemoTopic;
  onClose: () => void;
  onPass: (topic: DemoTopic) => void;
  onPracticeFaded: (topic: DemoTopic) => void;
}

const TEST_OUT_TIERS: DifficultyTier[] = [2, 2, 3];
const PASS_REQUIRED = 2;

export function TestOutModal({
  topic,
  onClose,
  onPass,
  onPracticeFaded,
}: Props) {
  const [questions, setQuestions] = useState<GeneratedQuestion[]>([]);
  const [loading, setLoading] = useState(Boolean(topic.template_id));
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [results, setResults] = useState<
    Array<{
      question: GeneratedQuestion;
      answerGiven: string;
      grade: GradeResult;
    }>
  >([]);
  const [unitWarning, setUnitWarning] = useState<string | null>(null);
  const [finished, setFinished] = useState(false);

  // Fallback principle self-diagnostic for non-template topics
  const [principleChecks, setPrincipleChecks] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!topic.template_id) return;
    let cancelled = false;

    async function loadDiagnostic() {
      setLoading(true);
      try {
        const baseSeed = Math.floor(Math.random() * 900_000) + 10_000;
        const loaded = await Promise.all(
          TEST_OUT_TIERS.map(async (tier, idx) => {
            const res = await fetch("/api/question", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                template_id: topic.template_id,
                difficulty: tier,
                seed: baseSeed + idx * 137,
              }),
            });
            const data = await res.json();
            return data.question as GeneratedQuestion;
          })
        );
        if (!cancelled) {
          setQuestions(loaded.filter(Boolean));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadDiagnostic();
    return () => {
      cancelled = true;
    };
  }, [topic.id, topic.template_id]);

  const currentQuestion = questions[index];
  const score = results.filter((r) => r.grade.correct).length;
  const passed = score >= PASS_REQUIRED;

  async function handleSubmitAnswer(e: React.FormEvent) {
    e.preventDefault();
    if (!currentQuestion || !answer.trim() || submitting) return;
    setSubmitting(true);
    setUnitWarning(null);
    try {
      const res = await fetch("/api/grade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          answer,
          answer_spec: currentQuestion.answer_spec,
          distractors: currentQuestion.distractors_json,
        }),
      });
      const grade: GradeResult = await res.json();

      if (grade.status === "missing_unit") {
        setUnitWarning(grade.feedback);
        return;
      }

      const nextResults = [
        ...results,
        { question: currentQuestion, answerGiven: answer, grade },
      ];
      setResults(nextResults);
      setAnswer("");

      if (index + 1 >= questions.length) {
        const finalScore = nextResults.filter((r) => r.grade.correct).length;
        setFinished(true);
        if (finalScore >= PASS_REQUIRED) {
          onPass(topic);
        }
      } else {
        setIndex((i) => i + 1);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs dark:bg-black/70">
      <div className="max-h-[90vh] w-full max-w-xl space-y-4 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
              <ShieldCheck className="h-4 w-4" />
              <span>Test Out Diagnostic • Unassisted</span>
            </div>
            <h3 className="mt-1 text-lg font-bold text-slate-900 dark:text-slate-100">
              {topic.title}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Year {topic.year_group} {topic.subject_name} • Pass to move directly to Strong (12-day FSRS verification window)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            Close
          </button>
        </div>

        {/* Non-template fallback: principle readiness check */}
        {!topic.template_id ? (
          <div className="space-y-4">
            <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-800/70 dark:text-slate-300">
              Live auto-generated questions aren&apos;t linked to this topic yet. Confirm you can recall every core principle below to verify it at 12-day stability:
            </p>
            <div className="space-y-2">
              {topic.key_principles.map((p) => (
                <label
                  key={p.slug}
                  className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 p-3 text-xs hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/40 dark:hover:bg-slate-800"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(principleChecks[p.slug])}
                    onChange={(e) =>
                      setPrincipleChecks((prev) => ({
                        ...prev,
                        [p.slug]: e.target.checked,
                      }))
                    }
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-600 dark:border-slate-600"
                  />
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-slate-100">{p.title}</p>
                    <p className="mt-0.5 text-slate-500 dark:text-slate-400">{p.rule}</p>
                  </div>
                </label>
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={
                  topic.key_principles.length > 0 &&
                  !topic.key_principles.every((p) => principleChecks[p.slug])
                }
                onClick={() => {
                  onPass(topic);
                  onClose();
                }}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-40"
              >
                Confirm &amp; Mark Strong (12d)
              </button>
            </div>
          </div>
        ) : loading ? (
          <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
            Preparing 3 medium-to-hard diagnostic questions...
          </div>
        ) : finished ? (
          <div className="space-y-4">
            <div
              className={`rounded-2xl border p-5 text-center ${
                passed
                  ? "border-emerald-200 bg-emerald-50/70 dark:border-emerald-500/30 dark:bg-emerald-950/40"
                  : "border-amber-200 bg-amber-50/70 dark:border-amber-500/30 dark:bg-amber-950/40"
              }`}
            >
              <div
                className={`mx-auto flex h-12 w-12 items-center justify-center rounded-full text-white ${
                  passed ? "bg-emerald-600" : "bg-amber-500"
                }`}
              >
                {passed ? (
                  <Award className="h-6 w-6" />
                ) : (
                  <BookOpen className="h-6 w-6" />
                )}
              </div>
              <h4 className="mt-3 text-base font-bold text-slate-900 dark:text-slate-100">
                {passed
                  ? `Passed! ${score} / ${questions.length} — Node is now Strong (12d)`
                  : `Scored ${score} / ${questions.length} — Let's warm up first!`}
              </h4>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                {passed
                  ? "FSRS set a 12-day check-in so you don't waste time re-drilling what you already know."
                  : "No penalty at all! Starting with a quick Faded Example will get this locked in fast."}
              </p>
            </div>

            {/* Question-by-question review */}
            <div className="space-y-2">
              {results.map((r, i) => (
                <div
                  key={i}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs dark:border-slate-700 dark:bg-slate-800/60"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold text-slate-900 dark:text-slate-100">
                      Q{i + 1}: {r.question.prompt_markdown}
                    </p>
                    {r.grade.correct ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <XCircle className="h-4 w-4 shrink-0 text-rose-500 dark:text-rose-400" />
                    )}
                  </div>
                  <p className="mt-1 text-slate-600 dark:text-slate-300">
                    Your answer: <span className="font-mono font-semibold">{r.answerGiven}</span>
                    {!r.grade.correct && (
                      <>
                        {" "}• Expected:{" "}
                        <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                          {r.question.answer_spec.expected_latex}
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

            <div className="flex flex-wrap justify-end gap-2">
              {!passed && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onPracticeFaded(topic);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  Try Faded Example
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500"
              >
                Back to Skill Tree
              </button>
            </div>
          </div>
        ) : currentQuestion ? (
          <div className="space-y-4">
            {/* Step progress bar */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  Question {index + 1} of {questions.length} (Tier {currentQuestion.difficulty}/3)
                </span>
                <span>Need {PASS_REQUIRED}/{questions.length} to Test Out</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all"
                  style={{ width: `${((index + 1) / questions.length) * 100}%` }}
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                <Calculator className="h-3.5 w-3.5" />
                {currentQuestion.calculator_allowed ? "Calculator Allowed" : "Non-Calculator"}
              </span>
              <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
                No hints • Unassisted check
              </span>
            </div>

            <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {currentQuestion.prompt_markdown}
            </p>

            {currentQuestion.diagram_spec && (
              <GeometryDiagram spec={currentQuestion.diagram_spec} />
            )}

            <form onSubmit={handleSubmitAnswer} className="space-y-3">
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  autoFocus
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value)}
                  placeholder="Type your answer..."
                  className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2.5 font-mono text-base text-slate-900 outline-none placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-emerald-400 dark:focus:ring-emerald-500/20"
                />
                <button
                  type="submit"
                  disabled={submitting || !answer.trim()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-40"
                >
                  {index + 1 === questions.length ? "Finish" : "Next"}
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
              {unitWarning && (
                <p className="rounded-lg bg-amber-50 p-2.5 text-xs font-medium text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                  {unitWarning}
                </p>
              )}
            </form>
          </div>
        ) : null}
      </div>
    </div>
  );
}

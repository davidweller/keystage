"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Calculator,
  Camera,
  CheckCircle2,
  ChevronRight,
  Flag,
  HelpCircle,
  Lightbulb,
  PenTool,
  RefreshCw,
  Sparkles,
  XCircle,
} from "lucide-react";
import type {
  ActivityType,
  ConfidenceLevel,
  GeneratedQuestion,
  ReviewStateRecord,
} from "@/lib/types";
import type { GradeResult } from "@/lib/math/grader";
import type { DemoTopic } from "@/lib/demo-data";
import { GeometryDiagram } from "./GeometryDiagram";
import { ScratchpadCanvas } from "./ScratchpadCanvas";
import { ScientificCalculator } from "./ScientificCalculator";
import { MathKeypad } from "./MathKeypad";
import { MathLiveInput, type MathLiveInputHandle } from "./MathLiveInput";
import { deterministicShuffle, formatMathDisplay } from "@/lib/math/display";

type PracticeMode =
  | "free_response"
  | "mcq"
  | "spot_the_mistake"
  | "worked_example"
  | "paper_self_check";

interface Props {
  topic: DemoTopic;
  reviewState: ReviewStateRecord;
  initialMode?: PracticeMode;
  onAttemptComplete: (payload: {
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
  onFlagForParent: (topic: DemoTopic, note: string) => void;
  onReportQuestionIssue: (question: GeneratedQuestion, reason: string) => void;
}

export function PracticeArena({
  topic,
  reviewState,
  initialMode = "free_response",
  onAttemptComplete,
  onFlagForParent,
  onReportQuestionIssue,
}: Props) {
  const [mode, setMode] = useState<PracticeMode>(initialMode);
  const [question, setQuestion] = useState<GeneratedQuestion | null>(null);
  const [loading, setLoading] = useState(true);
  const [answer, setAnswer] = useState("");
  const [confidence, setConfidence] = useState<ConfidenceLevel>("medium");
  const [hintsUsed, setHintsUsed] = useState(0);
  const [showScratchpad, setShowScratchpad] = useState(false);
  const [showCalculator, setShowCalculator] = useState(false);
  const [paperRevealed, setPaperRevealed] = useState(false);
  const [paperPhotoChecking, setPaperPhotoChecking] = useState(false);
  const [paperVisionNotice, setPaperVisionNotice] = useState<string | null>(null);
  const [paperVisionDraft, setPaperVisionDraft] = useState<{
    transcription: string;
    feedback: string;
    confirmed: boolean;
  } | null>(null);
  const [gradeResult, setGradeResult] = useState<GradeResult | null>(null);
  const [aiErrorInsight, setAiErrorInsight] = useState<{
    error_label: "likely_slip" | "likely_misconception";
    explanation: string;
  } | null>(null);
  const [engineFeedback, setEngineFeedback] = useState<{
    modalityNote: string;
    hypercorrectionTriggered: boolean;
    prereqCredited: string[];
  } | null>(null);
  const [selectedMistakeStep, setSelectedMistakeStep] = useState<number | null>(
    null
  );
  const [selectedMcqLatex, setSelectedMcqLatex] = useState<string | null>(null);
  const [reportedBanner, setReportedBanner] = useState(false);
  const [flaggedBanner, setFlaggedBanner] = useState(false);
  const [plainMathMode, setPlainMathMode] = useState(false);
  const startTimeRef = useRef<number>(Date.now());
  const mathInputRef = useRef<MathLiveInputHandle | null>(null);

  async function loadQuestion(seedOverride?: number) {
    setLoading(true);
    setAnswer("");
    setHintsUsed(0);
    setPaperRevealed(false);
    setPaperVisionNotice(null);
    setPaperVisionDraft(null);
    setShowCalculator(false);
    setGradeResult(null);
    setAiErrorInsight(null);
    setEngineFeedback(null);
    setSelectedMistakeStep(null);
    setSelectedMcqLatex(null);
    setReportedBanner(false);
    setFlaggedBanner(false);
    startTimeRef.current = Date.now();

    if (!topic.template_id) {
      setQuestion(null);
      setLoading(false);
      return;
    }

    try {
      const res = await fetch("/api/question", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          template_id: topic.template_id,
          difficulty: reviewState.difficulty_tier,
          seed: seedOverride ?? Math.floor(Math.random() * 1_000_000),
        }),
      });
      const data = await res.json();
      setQuestion(data.question);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setMode(initialMode);
    loadQuestion();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topic.id, initialMode]);

  function insertMathSnippet(latexSnippet: string, plainSnippet?: string) {
    mathInputRef.current?.insert(latexSnippet, plainSnippet);
  }

  async function submitFreeResponse() {
    if (!question || !answer.trim()) return;

    const res = await fetch("/api/grade", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        answer,
        answer_spec: question.answer_spec,
        distractors: question.distractors_json,
      }),
    });
    const result: GradeResult = await res.json();
    setGradeResult(result);

    // If only missing unit, prompt cleanly without penalising yet
    if (result.status === "missing_unit") return;

    const elapsed = Date.now() - startTimeRef.current;
    const fb = onAttemptComplete({
      question,
      activityType: mode === "worked_example" ? "faded_example" : "free_response",
      answerGiven: answer,
      correct: result.correct,
      hintsUsed,
      confidence,
      timeTakenMs: elapsed,
      misconceptionTag: result.misconception_tag,
    });
    setEngineFeedback(fb);

    // Deterministic-first: only call Haiku error classifier on novel wrong answers
    if (!result.correct && !result.matched_distractor) {
      fetch("/api/ai/classify-error", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt_markdown: question.prompt_markdown,
          expected_latex: question.answer_spec.expected_latex,
          student_answer: answer,
          topic_title: topic.title,
        }),
      })
        .then((r) => r.json())
        .then((data) => {
          if (data?.result?.explanation && !data.fallback) {
            setAiErrorInsight(data.result);
          }
        })
        .catch(() => {
          // Graceful deterministic fallback — no UI noise
        });
    }
  }

  async function handleCheckFreeResponse(e: React.FormEvent) {
    e.preventDefault();
    await submitFreeResponse();
  }

  function handleSpotMistakePick(stepNumber: number) {
    if (!question || selectedMistakeStep !== null) return;
    setSelectedMistakeStep(stepNumber);
    const flawedStep = question.worked_solution_steps.find(
      (s) => s.is_flawed_step
    );
    const isCorrect = flawedStep?.step_number === stepNumber;
    const elapsed = Date.now() - startTimeRef.current;

    setGradeResult({
      correct: isCorrect,
      status: isCorrect ? "correct" : "incorrect",
      feedback: isCorrect
        ? `Sharp eye! Step ${stepNumber} was the trap. ${flawedStep?.mistake_reason ?? ""}`
        : `Not Step ${stepNumber}—the slip happened in Step ${flawedStep?.step_number}. ${flawedStep?.mistake_reason ?? ""}`,
      misconception_tag: isCorrect ? null : "missed-error-analysis",
      matched_distractor: null,
      normalised_input: `step-${stepNumber}`,
    });

    const fb = onAttemptComplete({
      question,
      activityType: "spot_the_mistake",
      answerGiven: `step-${stepNumber}`,
      correct: isCorrect,
      hintsUsed,
      confidence,
      timeTakenMs: elapsed,
      misconceptionTag: isCorrect ? null : "missed-error-analysis",
    });
    setEngineFeedback(fb);
  }

  async function handlePaperPhotoUpload(
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];
    if (!file || !question) return;
    setPaperPhotoChecking(true);
    setPaperVisionNotice(null);
    setPaperVisionDraft(null);

    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const img = new Image();
          img.onload = () => {
            const maxW = 720;
            const scale = Math.min(1, maxW / img.width);
            const canvas = document.createElement("canvas");
            canvas.width = Math.max(1, Math.round(img.width * scale));
            canvas.height = Math.max(1, Math.round(img.height * scale));
            const ctx = canvas.getContext("2d");
            if (!ctx) return reject(new Error("Canvas unavailable"));
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            resolve(canvas.toDataURL("image/jpeg", 0.8));
          };
          img.onerror = () => reject(new Error("Could not decode image"));
          img.src = String(reader.result);
        };
        reader.onerror = () => reject(new Error("Could not read file"));
        reader.readAsDataURL(file);
      });

      const res = await fetch("/api/ai/check-working", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          image_data_url: dataUrl,
          prompt_markdown: question.prompt_markdown,
          expected_latex: question.answer_spec.expected_latex,
        }),
      });
      const data = await res.json();
      if (data.fallback) {
        setPaperVisionNotice(data.message);
      } else if (data.result) {
        setPaperVisionDraft({
          transcription: data.result.transcription,
          feedback: data.result.feedback,
          confirmed: false,
        });
      }
    } catch {
      setPaperVisionNotice(
        "Could not process that photo—use Reveal Worked Mark Scheme to self-check cleanly."
      );
    } finally {
      setPaperPhotoChecking(false);
      e.target.value = "";
    }
  }

  function handlePaperSelfGrade(gotItRight: boolean) {
    if (!question) return;
    const elapsed = Date.now() - startTimeRef.current;
    setGradeResult({
      correct: gotItRight,
      status: gotItRight ? "correct" : "incorrect",
      feedback: gotItRight
        ? "Nice notebook working—logged to your learning record."
        : "Logged! Check the worked steps above and try a fresh variant when ready.",
      misconception_tag: null,
      matched_distractor: null,
      normalised_input: gotItRight ? "paper-correct" : "paper-review",
    });
    const fb = onAttemptComplete({
      question,
      activityType: "paper_self_check",
      answerGiven: gotItRight ? "self_checked_correct" : "self_checked_incorrect",
      correct: gotItRight,
      hintsUsed,
      confidence,
      timeTakenMs: elapsed,
      misconceptionTag: null,
    });
    setEngineFeedback(fb);
  }

  const hasMistakeVariant = Boolean(
    question?.worked_solution_steps.some((s) => s.is_flawed_step)
  );
  const hasMcqOptions = (question?.distractors_json.length ?? 0) >= 2;

  const mcqOptions =
    question && hasMcqOptions
      ? deterministicShuffle(
          [
            {
              latex: question.answer_spec.expected_latex,
              isCorrect: true,
              misconception_tag: null as string | null,
              feedback: "Spot on! (Recognition mode dampens FSRS stability compared to free response.)",
            },
            ...question.distractors_json.slice(0, 3).map((d) => ({
              latex: d.latex,
              isCorrect: false,
              misconception_tag: d.misconception_tag ?? null,
              feedback: d.feedback ?? "Not quite—check the worked solution below.",
            })),
          ],
          `${question.id ?? topic.id}-${question.answer_spec.expected_latex}`
        )
      : [];

  function handleMcqPick(option: (typeof mcqOptions)[number]) {
    if (!question || selectedMcqLatex !== null) return;
    setSelectedMcqLatex(option.latex);
    const elapsed = Date.now() - startTimeRef.current;

    setGradeResult({
      correct: option.isCorrect,
      status: option.isCorrect ? "correct" : "incorrect",
      feedback: option.feedback,
      misconception_tag: option.isCorrect ? null : option.misconception_tag,
      matched_distractor: option.isCorrect
        ? null
        : (question.distractors_json.find((d) => d.latex === option.latex) ?? null),
      normalised_input: option.latex,
    });

    const fb = onAttemptComplete({
      question,
      activityType: "mcq",
      answerGiven: option.latex,
      correct: option.isCorrect,
      hintsUsed,
      confidence,
      timeTakenMs: elapsed,
      misconceptionTag: option.isCorrect ? null : option.misconception_tag,
    });
    setEngineFeedback(fb);
  }

  return (
    <div className="space-y-4">
      {/* Header & Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
            <span>Year {topic.year_group} {topic.subject_name}</span>
            <span>•</span>
            <span>Tier {reviewState.difficulty_tier}/3</span>
          </div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">{topic.title}</h2>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: "free_response", label: "Practice" },
              ...(hasMcqOptions ? [{ id: "mcq", label: "Multiple Choice" }] : []),
              ...(hasMistakeVariant
                ? [{ id: "spot_the_mistake", label: "Spot the Mistake" }]
                : []),
              { id: "worked_example", label: "Faded Example" },
              { id: "paper_self_check", label: "Paper Mode" },
            ] as Array<{ id: PracticeMode; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setMode(tab.id);
                setGradeResult(null);
                setEngineFeedback(null);
                setSelectedMistakeStep(null);
                setSelectedMcqLatex(null);
                setPaperRevealed(false);
              }}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                mode === tab.id
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Question Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        {loading || !question ? (
          <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
            Generating verified question...
          </div>
        ) : (
          <div className="space-y-4">
            {/* Badges Row */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  <Calculator className="h-3.5 w-3.5" />
                  {question.calculator_allowed ? "Calculator Allowed" : "Non-Calculator"}
                </span>
                <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
                  {question.command_word} • {question.mark_value}{" "}
                  {question.mark_value === 1 ? "mark" : "marks"}
                </span>
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                  Auto-verified ({question.status})
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {question.calculator_allowed && (
                  <button
                    type="button"
                    onClick={() => setShowCalculator((c) => !c)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                      showCalculator
                        ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-500/20 dark:text-emerald-300"
                        : "border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                    }`}
                  >
                    <Calculator className="h-3.5 w-3.5" />
                    {showCalculator ? "Hide Calculator" : "Calculator"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowScratchpad((s) => !s)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                    showScratchpad
                      ? "border-indigo-300 bg-indigo-50 text-indigo-700 dark:border-indigo-500/40 dark:bg-indigo-500/20 dark:text-indigo-300"
                      : "border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                  }`}
                >
                  <PenTool className="h-3.5 w-3.5" />
                  {showScratchpad ? "Hide Scratchpad" : "Scratchpad"}
                </button>
              </div>
            </div>

            {/* Prompt */}
            <p className="text-base font-semibold text-slate-900 sm:text-lg dark:text-slate-100">
              {question.prompt_markdown}
            </p>

            {/* Diagram if present */}
            {question.diagram_spec && (
              <GeometryDiagram spec={question.diagram_spec} />
            )}

            {/* On-Screen Scientific Calculator (only when calculator_allowed) */}
            {showCalculator && question.calculator_allowed && (
              <div className="max-w-xs">
                <ScientificCalculator
                  onInsertResult={(val) => {
                    mathInputRef.current?.setValue(val);
                  }}
                />
              </div>
            )}

            {/* Local Scratchpad (with optional on-demand Vision working check) */}
            {showScratchpad && (
              <ScratchpadCanvas
                promptMarkdown={question.prompt_markdown}
                expectedLatex={question.answer_spec.expected_latex}
              />
            )}

            {/* MODE: MULTIPLE CHOICE (MODALITY-WEIGHTED) */}
            {mode === "mcq" && mcqOptions.length > 0 && (
              <div className="space-y-3 rounded-xl border border-indigo-100 bg-indigo-50/40 p-4 dark:border-indigo-500/30 dark:bg-indigo-950/30">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-indigo-800 dark:text-indigo-300">
                    Choose the correct answer (recognition mode caps FSRS stability)
                  </p>
                  <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                    <span className="font-medium">Confidence:</span>
                    {(["low", "medium", "high"] as ConfidenceLevel[]).map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        disabled={selectedMcqLatex !== null}
                        onClick={() => setConfidence(lvl)}
                        className={`rounded-lg px-2 py-0.5 text-[11px] font-semibold capitalize transition ${
                          confidence === lvl
                            ? "bg-slate-900 text-white dark:bg-indigo-500 dark:text-white"
                            : "bg-white text-slate-600 hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                        }`}
                      >
                        {lvl}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {mcqOptions.map((opt, idx) => {
                    const letter = String.fromCharCode(65 + idx);
                    const isPicked = selectedMcqLatex === opt.latex;
                    const showTruth = selectedMcqLatex !== null;
                    return (
                      <button
                        key={`${opt.latex}-${idx}`}
                        type="button"
                        disabled={showTruth}
                        onClick={() => handleMcqPick(opt)}
                        className={`flex items-center gap-3 rounded-xl border p-3 text-left text-sm font-semibold transition ${
                          showTruth && opt.isCorrect
                            ? "border-emerald-400 bg-emerald-50 text-emerald-950 dark:border-emerald-500/50 dark:bg-emerald-950/50 dark:text-emerald-200"
                            : isPicked && !opt.isCorrect
                              ? "border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-500/50 dark:bg-rose-950/50 dark:text-rose-200"
                              : "border-slate-200 bg-white text-slate-800 hover:border-indigo-400 hover:bg-indigo-50/30 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-indigo-400 dark:hover:bg-indigo-950/40"
                        }`}
                      >
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                          {letter}
                        </span>
                        <span className="font-mono text-base">
                          {formatMathDisplay(opt.latex, question.answer_spec.unit)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* MODE: SPOT THE MISTAKE */}
            {mode === "spot_the_mistake" && (
              <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/50 p-4 dark:border-amber-500/30 dark:bg-amber-950/30">
                <p className="text-xs font-semibold uppercase tracking-wide text-amber-800 dark:text-amber-300">
                  A student tried this problem and made a mistake. Tap the step where it went wrong:
                </p>
                <div className="space-y-2">
                  {question.worked_solution_steps.map((step) => {
                    const isPicked = selectedMistakeStep === step.step_number;
                    const showTruth = selectedMistakeStep !== null;
                    return (
                      <button
                        key={step.step_number}
                        type="button"
                        onClick={() => handleSpotMistakePick(step.step_number)}
                        disabled={selectedMistakeStep !== null}
                        className={`flex w-full items-start gap-3 rounded-xl border p-3 text-left text-sm transition ${
                          showTruth && step.is_flawed_step
                            ? "border-emerald-400 bg-emerald-50 text-emerald-950 dark:border-emerald-500/50 dark:bg-emerald-950/50 dark:text-emerald-200"
                            : isPicked
                              ? "border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-500/50 dark:bg-rose-950/50 dark:text-rose-200"
                              : "border-slate-200 bg-white text-slate-800 hover:border-indigo-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-indigo-400"
                        }`}
                      >
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                          {step.step_number}
                        </span>
                        <span>{step.flawed_explanation ?? step.explanation}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* MODE: FADED / WORKED EXAMPLE */}
            {mode === "worked_example" && (
              <div className="space-y-2 rounded-xl border border-sky-200 bg-sky-50/60 p-4 dark:border-sky-500/30 dark:bg-sky-950/30">
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-sky-800 dark:text-sky-300">
                  <BookOpen className="h-3.5 w-3.5" />
                  <span>Worked → Faded Example (scaffolding won&apos;t inflate FSRS)</span>
                </div>
                {question.worked_solution_steps.map((step) => {
                  const isFaded = question.faded_step_indices.includes(
                    step.step_number
                  );
                  return (
                    <div
                      key={step.step_number}
                      className="rounded-lg bg-white p-3 text-sm text-slate-700 shadow-2xs dark:bg-slate-900 dark:text-slate-200"
                    >
                      <span className="font-semibold text-sky-700 dark:text-sky-400">
                        Step {step.step_number}:{" "}
                      </span>
                      {isFaded ? (
                        <span className="italic text-slate-500 dark:text-slate-400">
                          Your turn — complete this final step below!
                        </span>
                      ) : (
                        step.explanation
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* MODE: PAPER-WORKING SELF-CHECK */}
            {mode === "paper_self_check" && (
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/60">
                <p className="text-sm text-slate-700 dark:text-slate-300">
                  Work this out in your real notebook, then reveal the step-by-step mark scheme—or snap a photo of your paper working for an optional Vision step check.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  {!paperRevealed && (
                    <button
                      type="button"
                      onClick={() => setPaperRevealed(true)}
                      className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                    >
                      Reveal Worked Mark Scheme
                    </button>
                  )}
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-indigo-200 bg-white px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 dark:border-indigo-500/30 dark:bg-slate-900 dark:text-indigo-300 dark:hover:bg-indigo-950/50">
                    <Camera className="h-4 w-4" />
                    <span>
                      {paperPhotoChecking ? "Reading photo..." : "Snap / Upload Paper Working"}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={handlePaperPhotoUpload}
                      disabled={paperPhotoChecking}
                      className="hidden"
                    />
                  </label>
                </div>

                {paperVisionNotice && (
                  <p className="rounded-lg bg-white p-2.5 text-xs text-slate-600 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700">
                    {paperVisionNotice}
                  </p>
                )}

                {paperVisionDraft && (
                  <div className="space-y-2 rounded-xl border border-indigo-200 bg-white p-3 text-xs dark:border-indigo-500/30 dark:bg-slate-900">
                    <p className="font-bold text-indigo-900 dark:text-indigo-200">
                      Confirm transcription of your notebook photo:
                    </p>
                    <p className="rounded-lg bg-slate-50 p-2 font-mono text-slate-800 dark:bg-slate-950 dark:text-slate-200">
                      {paperVisionDraft.transcription}
                    </p>
                    {!paperVisionDraft.confirmed ? (
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setPaperVisionDraft((prev) =>
                              prev ? { ...prev, confirmed: true } : null
                            )
                          }
                          className="rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-700"
                        >
                          Yes, show step feedback
                        </button>
                        <button
                          type="button"
                          onClick={() => setPaperVisionDraft(null)}
                          className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                        >
                          Misread — dismiss
                        </button>
                      </div>
                    ) : (
                      <p className="font-medium text-emerald-800 dark:text-emerald-300">
                        {paperVisionDraft.feedback}
                      </p>
                    )}
                  </div>
                )}

                {paperRevealed && (
                  <div className="space-y-3">
                    <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
                      {question.worked_solution_steps.map((s) => (
                        <p key={s.step_number} className="text-sm text-slate-700 dark:text-slate-300">
                          <span className="font-semibold text-indigo-700 dark:text-indigo-400">
                            Step {s.step_number}:{" "}
                          </span>
                          {s.explanation}
                        </p>
                      ))}
                    </div>
                    {!gradeResult && (
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => handlePaperSelfGrade(true)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          Got method & answer right
                        </button>
                        <button
                          type="button"
                          onClick={() => handlePaperSelfGrade(false)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-600"
                        >
                          <XCircle className="h-4 w-4" />
                          Made a slip / need more practice
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* ANSWER INPUT FOR FREE RESPONSE & WORKED/FADED MODE */}
            {(mode === "free_response" || mode === "worked_example") && (
              <form onSubmit={handleCheckFreeResponse} className="space-y-3">
                {/* Curated Per-Question-Type Touch Math Keypad + MathLive Palette */}
                <MathKeypad
                  checkMode={question.answer_spec.check_mode}
                  unitHint={question.answer_spec.unit}
                  subjectSlug={topic.subject_slug}
                  visualMathActive={!plainMathMode}
                  onInsert={insertMathSnippet}
                  onBackspace={() => mathInputRef.current?.backspace()}
                  onClear={() => mathInputRef.current?.clear()}
                  onToggleVirtualKeyboard={() =>
                    mathInputRef.current?.toggleVirtualKeyboard()
                  }
                  onTogglePlainMode={() => setPlainMathMode((p) => !p)}
                />

                <div className="flex flex-col gap-2 sm:flex-row">
                  <MathLiveInput
                    ref={mathInputRef}
                    value={answer}
                    onChange={setAnswer}
                    onSubmit={submitFreeResponse}
                    plainMode={plainMathMode}
                    placeholder={
                      question.answer_spec.check_mode === "factorised"
                        ? "e.g. 3(2x + 5) or (x + 2)(x + 3)"
                        : question.answer_spec.check_mode === "expanded"
                          ? "e.g. x² + 5x + 6"
                          : question.answer_spec.check_mode === "simplified_fraction"
                            ? "e.g. 3/4"
                            : question.answer_spec.check_mode === "standard_form"
                              ? "e.g. 4.5 × 10⁴"
                              : question.answer_spec.check_mode === "ratio"
                                ? "e.g. 2:3"
                                : question.answer_spec.check_mode === "coordinate"
                                  ? "e.g. (5, -2)"
                                  : "Type your answer..."
                    }
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700"
                  >
                    Check Answer
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>

                {/* Confidence Selector (Decoupled from FSRS penalties) */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                    <span className="font-medium">Confidence:</span>
                    {(["low", "medium", "high"] as ConfidenceLevel[]).map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setConfidence(lvl)}
                        className={`rounded-lg px-2.5 py-1 font-semibold capitalize transition ${
                          confidence === lvl
                            ? "bg-slate-900 text-white dark:bg-indigo-500 dark:text-white"
                            : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                        }`}
                      >
                        {lvl}
                      </button>
                    ))}
                    <span className="hidden text-[11px] text-slate-400 sm:inline dark:text-slate-500">
                      (Never penalises FSRS)
                    </span>
                  </div>

                  {/* 2-Step Progressive Hint Ladder */}
                  {hintsUsed < 2 && !gradeResult?.correct && (
                    <button
                      type="button"
                      onClick={() => setHintsUsed((h) => Math.min(2, h + 1))}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 hover:text-amber-800 dark:text-amber-400 dark:hover:text-amber-300"
                    >
                      <Lightbulb className="h-3.5 w-3.5" />
                      {hintsUsed === 0 ? "Hint 1: Rule nudge" : "Hint 2: Show Step 1"}
                    </button>
                  )}
                </div>

                {/* Displayed Hints */}
                {hintsUsed >= 1 && (
                  <div className="space-y-1.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/40 dark:text-amber-200">
                    <p>
                      <strong>Hint 1 (Linked Principle):</strong>{" "}
                      {question.hint_principle ?? topic.recap_markdown}
                    </p>
                    {hintsUsed >= 2 && question.worked_solution_steps[0] && (
                      <p>
                        <strong>Hint 2 (Step 1):</strong>{" "}
                        {question.worked_solution_steps[0].explanation}
                      </p>
                    )}
                  </div>
                )}
              </form>
            )}

            {/* GRADING FEEDBACK + HYPERCORRECTION + ENGINE INSPECTOR */}
            {gradeResult && (
              <div
                className={`space-y-2 rounded-xl border p-4 ${
                  gradeResult.correct
                    ? "border-emerald-200 bg-emerald-50 text-emerald-950 dark:border-emerald-500/30 dark:bg-emerald-950/40 dark:text-emerald-200"
                    : gradeResult.status === "missing_unit" ||
                        gradeResult.status === "unsimplified" ||
                        gradeResult.status === "wrong_form"
                      ? "border-amber-200 bg-amber-50 text-amber-950 dark:border-amber-500/30 dark:bg-amber-950/40 dark:text-amber-200"
                      : "border-rose-200 bg-rose-50 text-rose-950 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-200"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 font-semibold">
                    {gradeResult.correct ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <XCircle className="h-5 w-5 text-rose-600 dark:text-rose-400" />
                    )}
                    <span>{gradeResult.feedback}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => loadQuestion()}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-2xs hover:bg-slate-50 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Next Variant
                  </button>
                </div>

                {/* Hypercorrection callout */}
                {engineFeedback?.hypercorrectionTriggered && (
                  <div className="rounded-lg border border-amber-300 bg-white/90 p-2.5 text-xs text-amber-950 dark:border-amber-500/40 dark:bg-slate-900/90 dark:text-amber-200">
                    <strong>High-confidence catch!</strong> Surprises like this are actually the stickiest way to learn—check the worked steps below while it&apos;s fresh.
                  </div>
                )}

                {/* Optional Haiku novel error insight */}
                {aiErrorInsight && !gradeResult.correct && (
                  <div className="rounded-lg border border-indigo-200 bg-white/90 p-2.5 text-xs text-slate-700 dark:border-indigo-500/30 dark:bg-slate-900/90 dark:text-slate-200">
                    <strong className="text-indigo-700 dark:text-indigo-400">
                      {aiErrorInsight.error_label === "likely_slip"
                        ? "Quick slip:"
                        : "Concept tip:"}
                    </strong>{" "}
                    {aiErrorInsight.explanation}
                  </div>
                )}

                {/* Worked steps on incorrect */}
                {!gradeResult.correct &&
                  gradeResult.status !== "missing_unit" &&
                  question.worked_solution_steps.length > 0 && (
                    <div className="space-y-1 rounded-lg bg-white/80 p-3 text-xs text-slate-700 dark:bg-slate-900/80 dark:text-slate-200">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">Worked solution:</p>
                      {question.worked_solution_steps.map((s) => (
                        <p key={s.step_number}>
                          {s.step_number}. {s.explanation}
                        </p>
                      ))}
                    </div>
                  )}

                {/* Implicit prerequisite credit celebration */}
                {engineFeedback && engineFeedback.prereqCredited.length > 0 && (
                  <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-800 dark:text-emerald-300">
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>
                      Prerequisite credit automatically applied to:{" "}
                      {engineFeedback.prereqCredited.join(", ")}
                    </span>
                  </div>
                )}

                {/* Engine telemetry line */}
                {engineFeedback && (
                  <div className="flex flex-wrap gap-2 pt-1 text-[11px] text-slate-600 dark:text-slate-300">
                    <span className="rounded bg-white/80 px-2 py-0.5 dark:bg-slate-900/80">
                      {engineFeedback.modalityNote}
                    </span>
                    {gradeResult.misconception_tag && (
                      <span className="rounded bg-white/80 px-2 py-0.5 font-mono text-rose-700 dark:bg-slate-900/80 dark:text-rose-300">
                        tag: {gradeResult.misconception_tag}
                      </span>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Footer Controls: Flag for Parent vs. Report Question Issue (strictly separated) */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onFlagForParent(
                      topic,
                      "Student requested a quick 5-minute chat on this topic."
                    );
                    setFlaggedBanner(true);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <Flag className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                  Flag for Parent
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onReportQuestionIssue(question, "wrong_answer");
                    setReportedBanner(true);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                  Report Question Issue
                </button>
              </div>

              <button
                type="button"
                onClick={() => loadQuestion()}
                className="inline-flex items-center gap-1 font-medium text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400"
              >
                <HelpCircle className="h-3.5 w-3.5" />
                Fresh numbers
              </button>
            </div>

            {flaggedBanner && (
              <p className="text-xs font-medium text-indigo-700 dark:text-indigo-300">
                Flagged for a quick 5-minute chat—this skill is paused in your queue until resolved (or whenever you tap &ldquo;I think I get it now&rdquo;).
              </p>
            )}
            {reportedBanner && (
              <p className="text-xs font-medium text-amber-700 dark:text-amber-300">
                Question quarantined for parent review and excluded from escalation counts.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

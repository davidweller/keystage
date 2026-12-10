"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Play,
  RotateCcw,
  ShieldCheck,
  XCircle,
  Zap,
} from "lucide-react";
import type {
  ActivityType,
  ConfidenceLevel,
  GeneratedQuestion,
  ReviewStateRecord,
} from "@/lib/types";
import type { GradeResult } from "@/lib/math/grader";
import type { DemoTopic } from "@/lib/demo-data";
import { isActivityAllowedForItem } from "@/lib/learning/fsrs";

interface Props {
  topics: DemoTopic[];
  reviewStates: Record<string, ReviewStateRecord>;
  onSkillAttempt: (payload: {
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
  onPrincipleAttempt: (payload: {
    topic: DemoTopic;
    principleSlug: string;
    prompt: string;
    expectedAnswer: string;
    correct: boolean;
    confidence: ConfidenceLevel;
    timeTakenMs: number;
  }) => void;
}

const SPRINT_SECONDS = 60;

type SprintMode = "principles" | "strong_skills";

interface PrincipleCardItem {
  topic: DemoTopic;
  slug: string;
  prompt: string;
  answer: string;
}

export function FluencySprintView({
  topics,
  reviewStates,
  onSkillAttempt,
  onPrincipleAttempt,
}: Props) {
  // PRD §5.1 & §12.3: Strictly restrict timed sprints to declarative principles & already-Strong skills
  const eligibleStrongTopics = useMemo(
    () =>
      topics.filter((t) => {
        if (!t.template_id) return false;
        const rs = reviewStates[t.skill_id];
        if (!rs) return false;
        return isActivityAllowedForItem("fluency_sprint", rs).allowed;
      }),
    [topics, reviewStates]
  );

  const principlePool = useMemo<PrincipleCardItem[]>(() => {
    const list: PrincipleCardItem[] = [];
    for (const t of topics) {
      if (t.subject_slug !== "ks3-maths" || t.unlock_state === "locked") continue;
      for (const p of t.key_principles) {
        list.push({
          topic: t,
          slug: p.slug,
          prompt: p.title,
          answer: p.rule,
        });
      }
    }
    return list;
  }, [topics]);

  const [sprintMode, setSprintMode] = useState<SprintMode>(
    eligibleStrongTopics.length > 0 ? "strong_skills" : "principles"
  );
  const [stage, setStage] = useState<"ready" | "running" | "done">("ready");
  const [secondsLeft, setSecondsLeft] = useState(SPRINT_SECONDS);
  const [correctCount, setCorrectCount] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [itemStartedAt, setItemStartedAt] = useState<number>(Date.now());

  // Skill sprint state
  const [activeTopic, setActiveTopic] = useState<DemoTopic | null>(null);
  const [activeQuestion, setActiveQuestion] = useState<GeneratedQuestion | null>(null);
  const [answer, setAnswer] = useState("");
  const [flashMessage, setFlashMessage] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  // Principle sprint state
  const [principleIdx, setPrincipleIdx] = useState(0);
  const [principleRevealed, setPrincipleRevealed] = useState(false);

  // Countdown timer
  useEffect(() => {
    if (stage !== "running") return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setStage("done");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [stage]);

  async function loadNextSkillQuestion(stepNumber: number) {
    if (eligibleStrongTopics.length === 0) return;
    const topic = eligibleStrongTopics[stepNumber % eligibleStrongTopics.length];
    const seed = Date.now() + stepNumber * 173;
    const res = await fetch("/api/question", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        template_id: topic.template_id,
        difficulty: 1,
        seed,
      }),
    });
    const data = await res.json();
    setActiveTopic(topic);
    setActiveQuestion(data.question as GeneratedQuestion);
    setAnswer("");
    setItemStartedAt(Date.now());
  }

  async function startSprint() {
    setCorrectCount(0);
    setTotalCount(0);
    setSecondsLeft(SPRINT_SECONDS);
    setFlashMessage(null);
    setPrincipleRevealed(false);
    setPrincipleIdx(Math.floor(Math.random() * Math.max(1, principlePool.length)));
    setItemStartedAt(Date.now());
    setStage("running");

    if (sprintMode === "strong_skills") {
      await loadNextSkillQuestion(0);
    }
  }

  async function handleSkillSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!activeQuestion || !activeTopic || !answer.trim()) return;

    const res = await fetch("/api/grade", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        answer,
        answer_spec: activeQuestion.answer_spec,
        distractors: activeQuestion.distractors_json,
      }),
    });
    const grade: GradeResult = await res.json();
    if (grade.status === "missing_unit") {
      setFlashMessage({ ok: false, text: grade.feedback });
      return;
    }

    const elapsed = Math.max(400, Date.now() - itemStartedAt);
    const nextTotal = totalCount + 1;
    setTotalCount(nextTotal);
    if (grade.correct) setCorrectCount((c) => c + 1);
    setFlashMessage({
      ok: grade.correct,
      text: grade.correct
        ? "Fast & spot on!"
        : `Answer was ${activeQuestion.answer_spec.expected_latex}`,
    });

    onSkillAttempt({
      topicId: activeTopic.id,
      question: activeQuestion,
      activityType: "fluency_sprint",
      answerGiven: answer,
      correct: grade.correct,
      hintsUsed: 0,
      confidence: "high",
      timeTakenMs: elapsed,
      misconceptionTag: grade.misconception_tag,
    });

    await loadNextSkillQuestion(nextTotal);
  }

  function handlePrincipleGrade(gotIt: boolean) {
    const card = principlePool[principleIdx % principlePool.length];
    if (!card) return;
    const elapsed = Math.max(400, Date.now() - itemStartedAt);
    setTotalCount((t) => t + 1);
    if (gotIt) setCorrectCount((c) => c + 1);
    onPrincipleAttempt({
      topic: card.topic,
      principleSlug: card.slug,
      prompt: card.prompt,
      expectedAnswer: card.answer,
      correct: gotIt,
      confidence: gotIt ? "high" : "low",
      timeTakenMs: elapsed,
    });
    setPrincipleIdx((i) => (i + 1) % principlePool.length);
    setPrincipleRevealed(false);
    setItemStartedAt(Date.now());
  }

  const currentPrinciple = principlePool[principleIdx % Math.max(1, principlePool.length)];

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-amber-600 dark:text-amber-400">
              <Zap className="h-4 w-4" />
              <span>60-Second Automaticity Builder</span>
            </div>
            <h2 className="mt-1 text-lg font-bold text-slate-900 dark:text-slate-100">
              Fluency Sprint
            </h2>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              Timed sprints are strictly limited to <strong>declarative Principles</strong> and already-<strong>Strong skills</strong> so learning new methods stays completely stress-free.
            </p>
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300">
            <ShieldCheck className="h-4 w-4" />
            <span>
              {eligibleStrongTopics.length} Strong skill
              {eligibleStrongTopics.length === 1 ? "" : "s"} eligible
            </span>
          </div>
        </div>

        {stage === "ready" && (
          <div className="mt-5 space-y-4 border-t border-slate-100 pt-4 dark:border-slate-800">
            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                disabled={eligibleStrongTopics.length === 0}
                onClick={() => setSprintMode("strong_skills")}
                className={`rounded-xl border p-4 text-left transition ${
                  sprintMode === "strong_skills"
                    ? "border-indigo-500 bg-indigo-50/70 ring-1 ring-indigo-500 dark:border-indigo-400 dark:bg-indigo-500/15"
                    : "border-slate-200 bg-white hover:border-indigo-300 dark:border-slate-700 dark:bg-slate-800/80 dark:hover:border-indigo-400"
                } disabled:opacity-50`}
              >
                <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Strong Skills Sprint ({eligibleStrongTopics.length} unlocked)
                </p>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  Rapid-fire Tier 1 fluency questions exclusively from topics where your stability is ≥ 10 days and recall ≥ 85%.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setSprintMode("principles")}
                className={`rounded-xl border p-4 text-left transition ${
                  sprintMode === "principles"
                    ? "border-indigo-500 bg-indigo-50/70 ring-1 ring-indigo-500 dark:border-indigo-400 dark:bg-indigo-500/15"
                    : "border-slate-200 bg-white hover:border-indigo-300 dark:border-slate-700 dark:bg-slate-800/80 dark:hover:border-indigo-400"
                }`}
              >
                <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Formula &amp; Principle Blitz ({principlePool.length} cards)
                </p>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  Quick-fire recall of key KS3 Maths rules, definitions, and angle/formula facts.
                </p>
              </button>
            </div>

            <button
              type="button"
              onClick={startSprint}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-white shadow-xs hover:bg-amber-600"
            >
              <Play className="h-4 w-4" />
              Start 60-Second Sprint
            </button>
          </div>
        )}

        {stage === "running" && (
          <div className="mt-5 space-y-4 border-t border-slate-100 pt-4 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <div className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 font-mono text-sm font-bold text-amber-300 dark:bg-slate-800">
                <Clock className="h-4 w-4" />
                <span>{secondsLeft}s</span>
              </div>
              <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Score:{" "}
                <span className="font-mono text-sm font-bold text-emerald-700 dark:text-emerald-400">
                  {correctCount}
                </span>{" "}
                / {totalCount}
              </div>
            </div>

            {sprintMode === "strong_skills" && activeQuestion && activeTopic ? (
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/70">
                <p className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                  {activeTopic.title}
                </p>
                <p className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {activeQuestion.prompt_markdown}
                </p>
                <form onSubmit={handleSkillSubmit} className="flex gap-2">
                  <input
                    type="text"
                    autoFocus
                    value={answer}
                    onChange={(e) => setAnswer(e.target.value)}
                    placeholder="Quick answer..."
                    className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2 font-mono text-base text-slate-900 outline-none placeholder:text-slate-400 focus:border-amber-500 dark:border-slate-600 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                  >
                    Go
                  </button>
                </form>
                {flashMessage && (
                  <p
                    className={`text-xs font-semibold ${
                      flashMessage.ok
                        ? "text-emerald-700 dark:text-emerald-400"
                        : "text-rose-700 dark:text-rose-400"
                    }`}
                  >
                    {flashMessage.text}
                  </p>
                )}
              </div>
            ) : currentPrinciple ? (
              <div className="space-y-3 rounded-xl border border-indigo-100 bg-indigo-50/40 p-4 dark:border-indigo-500/30 dark:bg-indigo-950/30">
                <p className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                  {currentPrinciple.topic.title}
                </p>
                <p className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {currentPrinciple.prompt}
                </p>
                {!principleRevealed ? (
                  <button
                    type="button"
                    onClick={() => setPrincipleRevealed(true)}
                    className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    Show Rule
                  </button>
                ) : (
                  <div className="space-y-3">
                    <p className="rounded-lg bg-white p-3 text-sm font-semibold text-emerald-800 dark:bg-slate-900 dark:text-emerald-300">
                      {currentPrinciple.answer}
                    </p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handlePrincipleGrade(true)}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Knew it fast!
                      </button>
                      <button
                        type="button"
                        onClick={() => handlePrincipleGrade(false)}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-3 py-2 text-xs font-semibold text-white hover:bg-amber-600"
                      >
                        <XCircle className="h-4 w-4" />
                        Hesitated
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : null}
          </div>
        )}

        {stage === "done" && (
          <div className="mt-5 space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 text-center dark:border-emerald-500/30 dark:bg-emerald-950/40">
            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              Time&apos;s Up! {correctCount} / {totalCount} fluent recalls
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {totalCount > 0
                ? `${Math.round((correctCount / totalCount) * 100)}% accuracy in 60 seconds — awesome automaticity practice!`
                : "Ready for another 60-second sprint whenever you are."}
            </p>
            <button
              type="button"
              onClick={() => setStage("ready")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Sprint Again
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

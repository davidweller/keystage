"use client";

import { useState } from "react";
import {
  BookOpen,
  CheckCircle2,
  Eye,
  FlaskConical,
  Play,
  RotateCcw,
  Sparkles,
  XCircle,
} from "lucide-react";
import type { ConfidenceLevel } from "@/lib/types";
import type { DemoTopic } from "@/lib/demo-data";
import { MultiSubjectPractice } from "./MultiSubjectPractice";
import { RichMathText } from "./RichMathText";

interface Props {
  topic: DemoTopic;
  onClose: () => void;
  onStartPractice: (topic: DemoTopic) => void;
  onLogFlashcardAttempt: (payload: {
    topic: DemoTopic;
    principleSlug: string;
    prompt: string;
    expectedAnswer: string;
    correct: boolean;
    confidence: ConfidenceLevel;
    timeTakenMs: number;
  }) => void;
}

export function RecapFlashcardsModal({
  topic,
  onClose,
  onStartPractice,
  onLogFlashcardAttempt,
}: Props) {
  const [activeTab, setActiveTab] = useState<"recap" | "flashcards" | "interactive">("recap");
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [confidence, setConfidence] = useState<ConfidenceLevel>("medium");
  const [cardStartedAt, setCardStartedAt] = useState<number>(() => Date.now());
  const [results, setResults] = useState<Record<string, boolean>>({});
  const [revealedSlugs, setRevealedSlugs] = useState<Record<string, boolean>>({});

  const cards = topic.key_principles;
  const currentCard = cards[cardIndex];
  const allDone = cards.length > 0 && Object.keys(results).length >= cards.length;
  const gotRightCount = Object.values(results).filter(Boolean).length;

  function handleRateCard(gotIt: boolean) {
    if (!currentCard) return;
    const elapsed = Math.max(500, Date.now() - cardStartedAt);
    onLogFlashcardAttempt({
      topic,
      principleSlug: currentCard.slug,
      prompt: currentCard.title,
      expectedAnswer: currentCard.rule,
      correct: gotIt,
      confidence,
      timeTakenMs: elapsed,
    });
    setResults((prev) => ({ ...prev, [currentCard.slug]: gotIt }));

    if (cardIndex < cards.length - 1) {
      setCardIndex((i) => i + 1);
      setFlipped(false);
      setCardStartedAt(Date.now());
    }
  }

  function resetDeck() {
    setCardIndex(0);
    setFlipped(false);
    setResults({});
    setCardStartedAt(Date.now());
  }

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs dark:bg-black/70">
      <div className="max-h-[90vh] w-full max-w-xl space-y-4 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-bold uppercase tracking-wide text-indigo-600 dark:text-indigo-400">
                {topic.subject_name} • {topic.school_term}
              </span>
              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {topic.strand}
              </span>
              {topic.gcse_bridge && (
                <span className="rounded bg-violet-100 px-1.5 py-0.5 text-[10px] font-bold text-violet-800 dark:bg-violet-500/20 dark:text-violet-300">
                  GCSE Start
                </span>
              )}
            </div>
            <h3 className="mt-1 text-lg font-bold text-slate-900 dark:text-slate-100">
              {topic.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            Close
          </button>
        </div>

        {/* Mode Switcher: Quick Recap vs Interactive Principle Flashcards */}
        <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-semibold dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setActiveTab("recap")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
              activeTab === "recap"
                ? "bg-white text-indigo-700 shadow-2xs dark:bg-slate-700 dark:text-indigo-300"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            Quick Recap Sheet
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab("flashcards");
              setCardStartedAt(Date.now());
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
              activeTab === "flashcards"
                ? "bg-white text-indigo-700 shadow-2xs dark:bg-slate-700 dark:text-indigo-300"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Flashcards ({cards.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("interactive")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
              activeTab === "interactive"
                ? "bg-white text-indigo-700 shadow-2xs dark:bg-slate-700 dark:text-indigo-300"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
            }`}
          >
            <FlaskConical className="h-3.5 w-3.5" />
            Interactive Lab
          </button>
        </div>

        {activeTab === "interactive" ? (
          <MultiSubjectPractice
            topic={topic}
            onLogPractice={(correct, label) => {
              onLogFlashcardAttempt({
                topic,
                principleSlug: label.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
                prompt: label,
                expectedAnswer: "interactive",
                correct,
                confidence: "medium",
                timeTakenMs: 5000,
              });
            }}
          />
        ) : activeTab === "recap" ? (
          <div className="space-y-4">
            <p className="rounded-xl bg-slate-50 p-3.5 text-sm leading-relaxed text-slate-700 dark:bg-slate-800/70 dark:text-slate-300">
              <RichMathText text={topic.recap_markdown} />
            </p>

            {topic.reference_materials.length > 0 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-950 dark:border-amber-500/30 dark:bg-amber-950/35 dark:text-amber-200">
                <p className="font-bold uppercase tracking-wide text-amber-800 dark:text-amber-300">
                  Set Texts / Case Studies / Sources
                </p>
                <ul className="mt-1 space-y-1">
                  {topic.reference_materials.map((ref) => (
                    <li key={ref.title}>
                      <strong>{ref.title}</strong>
                      {ref.author_or_source ? ` — ${ref.author_or_source}` : ""}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="space-y-2.5">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Key Principles (Tap to peek)
              </p>
              {cards.map((p) => {
                const revealed = Boolean(revealedSlugs[p.slug]);
                return (
                  <div
                    key={p.slug}
                    className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800/60"
                  >
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {p.title}
                    </p>
                    {revealed ? (
                      <div className="mt-2 space-y-1 text-xs text-slate-700 dark:text-slate-300">
                        <p className="font-medium text-emerald-800 dark:text-emerald-300">
                          <RichMathText text={p.rule} />
                        </p>
                        {p.example && (
                          <p className="text-slate-500 dark:text-slate-400">
                            Example: <RichMathText text={p.example} />
                          </p>
                        )}
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          setRevealedSlugs((prev) => ({ ...prev, [p.slug]: true }))
                        }
                        className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Reveal answer
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ) : cards.length === 0 ? (
          <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500 dark:bg-slate-800/70 dark:text-slate-400">
            No declarative principle cards defined for this topic yet.
          </p>
        ) : allDone ? (
          <div className="space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 text-center dark:border-emerald-500/30 dark:bg-emerald-950/40">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-emerald-600 text-white">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div>
              <h4 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Deck Complete — {gotRightCount} / {cards.length} recalled!
              </h4>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                Every principle check has been logged to your learning profile and calibration stats.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={resetDeck}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Run Deck Again
              </button>
              {topic.template_id && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onStartPractice(topic);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  <Play className="h-3.5 w-3.5" />
                  Apply in Practice Arena
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Progress indicator */}
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>
                Card {cardIndex + 1} of {cards.length}
              </span>
              <span className="font-medium text-indigo-600 dark:text-indigo-400">
                Active recall • Confidence decoupled from FSRS
              </span>
            </div>

            {/* Flashcard body */}
            <div className="rounded-2xl border-2 border-indigo-100 bg-gradient-to-br from-white to-indigo-50/40 p-5 shadow-xs dark:border-indigo-500/30 dark:from-slate-900 dark:to-indigo-950/40">
              <p className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                Recall Principle
              </p>
              <p className="mt-2 text-base font-bold text-slate-900 dark:text-slate-100">
                {currentCard.title}
              </p>

              {/* Confidence before flipping */}
              {!flipped ? (
                <div className="mt-5 space-y-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                    <span className="font-medium">How sure are you?</span>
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
                  </div>
                  <button
                    type="button"
                    onClick={() => setFlipped(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                  >
                    <Eye className="h-4 w-4" />
                    Flip Card
                  </button>
                </div>
              ) : (
                <div className="mt-4 space-y-4 border-t border-indigo-100 pt-4 dark:border-indigo-500/30">
                  <div className="rounded-xl bg-white p-3.5 shadow-2xs dark:bg-slate-950">
                    <p className="text-sm font-semibold text-emerald-800 dark:text-emerald-300">
                      {currentCard.rule}
                    </p>
                    {currentCard.example && (
                      <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300">
                        <strong>Example:</strong> {currentCard.example}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleRateCard(true)}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Recalled it!
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRateCard(false)}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-semibold text-white hover:bg-amber-600"
                    >
                      <XCircle className="h-4 w-4" />
                      Still shaky — review again
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Footer CTA */}
        <div className="flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
          <span className="text-[11px] text-slate-400 dark:text-slate-500">
            Unscored recap never penalises your skill tree.
          </span>
          {topic.template_id && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onStartPractice(topic);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <Play className="h-3.5 w-3.5" />
              Practise Questions
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

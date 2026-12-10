"use client";

import { useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  FlaskConical,
  Lightbulb,
  Minus,
  Plus,
  RotateCcw,
  Scale,
  Sigma,
  Trophy,
  Undo2,
} from "lucide-react";
import type {
  ActivityType,
  ConfidenceLevel,
  GeneratedQuestion,
} from "@/lib/types";
import type { DemoTopic } from "@/lib/demo-data";
import {
  applyEquationOperation,
  buildAvailableOperations,
  CHEM_BALANCE_PUZZLES,
  createBalanceScaleAttemptQuestion,
  evaluateChemBalance,
  formatFullEquation,
  formatPanSide,
  isLinearEquationSolved,
  MATHS_BALANCE_PUZZLES,
  type BalanceGameMode,
  type EquationOperation,
  type LinearPanState,
} from "@/lib/learning/balance-scale";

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
  }) => {
    modalityNote: string;
    hypercorrectionTriggered: boolean;
    prereqCredited: string[];
  };
  onPracticeTopic?: (topic: DemoTopic) => void;
}

const ELEMENT_COLORS: Record<string, string> = {
  H: "bg-sky-100 text-sky-900 border-sky-300 dark:bg-sky-500/20 dark:text-sky-200 dark:border-sky-500/40",
  O: "bg-rose-100 text-rose-900 border-rose-300 dark:bg-rose-500/20 dark:text-rose-200 dark:border-rose-500/40",
  C: "bg-slate-200 text-slate-900 border-slate-400 dark:bg-slate-700 dark:text-slate-100 dark:border-slate-500",
  Mg: "bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-500/20 dark:text-emerald-200 dark:border-emerald-500/40",
  Cl: "bg-lime-100 text-lime-900 border-lime-300 dark:bg-lime-500/20 dark:text-lime-200 dark:border-lime-500/40",
  Fe: "bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-500/20 dark:text-amber-200 dark:border-amber-500/40",
  Na: "bg-violet-100 text-violet-900 border-violet-300 dark:bg-violet-500/20 dark:text-violet-200 dark:border-violet-500/40",
  N: "bg-indigo-100 text-indigo-900 border-indigo-300 dark:bg-indigo-500/20 dark:text-indigo-200 dark:border-indigo-500/40",
  Zn: "bg-cyan-100 text-cyan-900 border-cyan-300 dark:bg-cyan-500/20 dark:text-cyan-200 dark:border-cyan-500/40",
};

/**
 * Reusable interactive SVG Balance Scale with smooth CSS beam rotation,
 * hanging pans, and equilibrium glow!
 */
function InteractiveBalanceScaleSvg({
  leftLabel,
  rightLabel,
  leftSub,
  rightSub,
  tiltDeg,
  balanced,
  opBadge,
}: {
  leftLabel: string;
  rightLabel: string;
  leftSub?: string;
  rightSub?: string;
  tiltDeg: number;
  balanced: boolean;
  opBadge?: string | null;
}) {
  return (
    <div className="flex justify-center">
      <svg
        viewBox="0 0 460 225"
        className="w-full max-w-[480px]"
        role="img"
        aria-label={`Balance scale showing ${leftLabel} on left pan and ${rightLabel} on right pan`}
      >
        {/* Subtle equilibrium glow behind fulcrum */}
        {balanced && (
          <circle
            cx="230"
            cy="72"
            r="46"
            fill="#10b981"
            opacity="0.14"
          />
        )}

        {/* Base & central pillar */}
        <rect
          x="160"
          y="198"
          width="140"
          height="14"
          rx="7"
          className="fill-slate-300 dark:fill-slate-700"
        />
        <rect
          x="222"
          y="72"
          width="16"
          height="130"
          rx="6"
          className="fill-slate-400 dark:fill-slate-600"
        />
        {/* Fulcrum triangle */}
        <polygon
          points="230,52 214,76 246,76"
          className={
            balanced
              ? "fill-emerald-500"
              : "fill-indigo-500 dark:fill-indigo-400"
          }
        />

        {/* Rotating Beam & Hanging Pans */}
        <g
          style={{
            transform: `rotate(${tiltDeg}deg)`,
            transformOrigin: "230px 66px",
            transition: "transform 360ms cubic-bezier(0.34, 1.56, 0.64, 1)",
          }}
        >
          {/* Beam bar */}
          <rect
            x="64"
            y="61"
            width="332"
            height="10"
            rx="5"
            className={
              balanced
                ? "fill-emerald-600 dark:fill-emerald-400"
                : "fill-slate-700 dark:fill-slate-300"
            }
          />
          <circle cx="230" cy="66" r="6" fill="#ffffff" />

          {/* Left Pan Chains & Tray */}
          <line
            x1="88"
            y1="71"
            x2="58"
            y2="132"
            stroke="#94a3b8"
            strokeWidth="2"
          />
          <line
            x1="88"
            y1="71"
            x2="148"
            y2="132"
            stroke="#94a3b8"
            strokeWidth="2"
          />
          <path
            d="M 42 132 L 164 132 Q 152 152 103 152 Q 54 152 42 132 Z"
            className={
              balanced
                ? "fill-emerald-100 stroke-emerald-500 dark:fill-emerald-950/70 dark:stroke-emerald-400"
                : "fill-indigo-50 stroke-indigo-400 dark:fill-slate-800 dark:stroke-indigo-400"
            }
            strokeWidth="2.5"
          />

          {/* Left Pan Expression Card */}
          <rect
            x="38"
            y="88"
            width="130"
            height="42"
            rx="10"
            className="fill-white stroke-slate-200 dark:fill-slate-900 dark:stroke-slate-700"
            strokeWidth="1.5"
          />
          <text
            x="103"
            y="114"
            textAnchor="middle"
            className="fill-slate-900 text-[15px] font-black dark:fill-white"
          >
            {leftLabel}
          </text>
          {leftSub && (
            <text
              x="103"
              y="168"
              textAnchor="middle"
              className="fill-slate-500 text-[10px] font-bold dark:fill-slate-400"
            >
              {leftSub}
            </text>
          )}

          {/* Right Pan Chains & Tray */}
          <line
            x1="372"
            y1="71"
            x2="312"
            y2="132"
            stroke="#94a3b8"
            strokeWidth="2"
          />
          <line
            x1="372"
            y1="71"
            x2="402"
            y2="132"
            stroke="#94a3b8"
            strokeWidth="2"
          />
          <path
            d="M 296 132 L 418 132 Q 406 152 357 152 Q 308 152 296 132 Z"
            className={
              balanced
                ? "fill-emerald-100 stroke-emerald-500 dark:fill-emerald-950/70 dark:stroke-emerald-400"
                : "fill-indigo-50 stroke-indigo-400 dark:fill-slate-800 dark:stroke-indigo-400"
            }
            strokeWidth="2.5"
          />

          {/* Right Pan Expression Card */}
          <rect
            x="292"
            y="88"
            width="130"
            height="42"
            rx="10"
            className="fill-white stroke-slate-200 dark:fill-slate-900 dark:stroke-slate-700"
            strokeWidth="1.5"
          />
          <text
            x="357"
            y="114"
            textAnchor="middle"
            className="fill-slate-900 text-[15px] font-black dark:fill-white"
          >
            {rightLabel}
          </text>
          {rightSub && (
            <text
              x="357"
              y="168"
              textAnchor="middle"
              className="fill-slate-500 text-[10px] font-bold dark:fill-slate-400"
            >
              {rightSub}
            </text>
          )}

          {/* Simultaneous Operation Badges above both pans */}
          {opBadge && (
            <>
              <rect
                x="76"
                y="26"
                width="54"
                height="24"
                rx="12"
                className="fill-amber-500"
              />
              <text
                x="103"
                y="42"
                textAnchor="middle"
                className="fill-white text-[11px] font-black"
              >
                {opBadge}
              </text>
              <rect
                x="330"
                y="26"
                width="54"
                height="24"
                rx="12"
                className="fill-amber-500"
              />
              <text
                x="357"
                y="42"
                textAnchor="middle"
                className="fill-white text-[11px] font-black"
              >
                {opBadge}
              </text>
            </>
          )}
        </g>

        {/* Equilibrium Center Pill */}
        <rect
          x="196"
          y="18"
          width="68"
          height="24"
          rx="12"
          className={
            balanced
              ? "fill-emerald-600"
              : "fill-slate-200 dark:fill-slate-800"
          }
        />
        <text
          x="230"
          y="34"
          textAnchor="middle"
          className={
            balanced
              ? "fill-white text-[11px] font-black"
              : "fill-slate-700 text-[11px] font-black dark:fill-slate-200"
          }
        >
          {balanced ? "BALANCED" : "TILTED"}
        </text>
      </svg>
    </div>
  );
}

export function BalanceScaleView({
  topics,
  onAttemptComplete,
  onPracticeTopic,
}: Props) {
  const [mode, setMode] = useState<BalanceGameMode>("maths");
  const [mathsIdx, setMathsIdx] = useState(0);
  const [chemIdx, setChemIdx] = useState(0);

  // Maths state
  const mathsPuzzle = MATHS_BALANCE_PUZZLES[mathsIdx % MATHS_BALANCE_PUZZLES.length];
  const [history, setHistory] = useState<
    Array<{ state: LinearPanState; opLabel: string | null }>
  >(() => [{ state: MATHS_BALANCE_PUZZLES[0].initial, opLabel: null }]);
  const [lastOpBadge, setLastOpBadge] = useState<string | null>(null);
  const [mathsFeedback, setMathsFeedback] = useState<string>(
    "Tap an operation to apply it to BOTH pans simultaneously until x stands alone!"
  );

  // Chemistry state
  const chemPuzzle = CHEM_BALANCE_PUZZLES[chemIdx % CHEM_BALANCE_PUZZLES.length];
  const [reactantCoeffs, setReactantCoeffs] = useState<number[]>(() =>
    CHEM_BALANCE_PUZZLES[0].reactants.map(() => 1)
  );
  const [productCoeffs, setProductCoeffs] = useState<number[]>(() =>
    CHEM_BALANCE_PUZZLES[0].products.map(() => 1)
  );

  const [showHint, setShowHint] = useState(false);
  const [solvedMap, setSolvedMap] = useState<
    Record<string, { summary: string; modalityNote: string }>
  >({});
  const startedAtRef = useRef<number>(Date.now());

  const currentLinear = history[history.length - 1].state;
  const mathsSolved = isLinearEquationSolved(currentLinear);
  const availableOps = useMemo(
    () => buildAvailableOperations(currentLinear),
    [currentLinear]
  );

  const chemEval = useMemo(
    () => evaluateChemBalance(chemPuzzle, reactantCoeffs, productCoeffs),
    [chemPuzzle, reactantCoeffs, productCoeffs]
  );

  const chemTiltDeg = Math.max(
    -14,
    Math.min(14, (chemEval.rightTotalAtoms - chemEval.leftTotalAtoms) * 3.2)
  );

  function loadMathsPuzzle(nextIdx: number) {
    const wrapped = nextIdx % MATHS_BALANCE_PUZZLES.length;
    const p = MATHS_BALANCE_PUZZLES[wrapped];
    setMathsIdx(wrapped);
    setHistory([{ state: p.initial, opLabel: null }]);
    setLastOpBadge(null);
    setMathsFeedback(
      "Tap an operation to apply it to BOTH pans simultaneously until x stands alone!"
    );
    setShowHint(false);
    startedAtRef.current = Date.now();
  }

  function loadChemPuzzle(nextIdx: number) {
    const wrapped = nextIdx % CHEM_BALANCE_PUZZLES.length;
    const p = CHEM_BALANCE_PUZZLES[wrapped];
    setChemIdx(wrapped);
    setReactantCoeffs(p.reactants.map(() => 1));
    setProductCoeffs(p.products.map(() => 1));
    setShowHint(false);
    startedAtRef.current = Date.now();
  }

  function logSolved(
    gameMode: BalanceGameMode,
    puzzleId: string,
    answerGiven: string,
    hintsUsed: number
  ) {
    if (solvedMap[puzzleId]) return;
    const puzzle =
      gameMode === "maths"
        ? MATHS_BALANCE_PUZZLES.find((p) => p.id === puzzleId)!
        : CHEM_BALANCE_PUZZLES.find((p) => p.id === puzzleId)!;
    const { topicId, question } = createBalanceScaleAttemptQuestion(
      gameMode,
      puzzle,
      topics
    );
    const fb = onAttemptComplete({
      topicId,
      question,
      activityType: "balance_scale",
      answerGiven,
      correct: true,
      hintsUsed,
      confidence: hintsUsed === 0 ? "high" : "medium",
      timeTakenMs: Math.max(2000, Date.now() - startedAtRef.current),
      misconceptionTag: null,
    });
    setSolvedMap((prev) => ({
      ...prev,
      [puzzleId]: { summary: answerGiven, modalityNote: fb.modalityNote },
    }));
  }

  function handleApplyOp(op: EquationOperation) {
    if (mathsSolved) return;
    const res = applyEquationOperation(currentLinear, op);
    setMathsFeedback(res.message);
    if (!res.ok) return;

    const nextHistory = [...history, { state: res.nextState, opLabel: op.label }];
    setHistory(nextHistory);
    setLastOpBadge(op.label);

    if (res.solved) {
      const stepsTaken = nextHistory.length - 1;
      const hintsUsed =
        (showHint ? 1 : 0) + (stepsTaken > mathsPuzzle.optimalMoves + 2 ? 1 : 0);
      logSolved(
        "maths",
        mathsPuzzle.id,
        formatFullEquation(res.nextState),
        hintsUsed
      );
    }
  }

  function handleUndoMaths() {
    if (history.length <= 1 || mathsSolved) return;
    setHistory((h) => h.slice(0, -1));
    setLastOpBadge(null);
    setMathsFeedback("Stepped back one move.");
  }

  function adjustChemCoeff(side: "reactant" | "product", index: number, delta: number) {
    if (chemEval.isExactGraderMatch) return;
    const nextR =
      side === "reactant"
        ? reactantCoeffs.map((c, i) =>
            i === index ? Math.max(1, Math.min(8, c + delta)) : c
          )
        : reactantCoeffs;
    const nextP =
      side === "product"
        ? productCoeffs.map((c, i) =>
            i === index ? Math.max(1, Math.min(8, c + delta)) : c
          )
        : productCoeffs;

    setReactantCoeffs(nextR);
    setProductCoeffs(nextP);

    const check = evaluateChemBalance(chemPuzzle, nextR, nextP);
    if (check.isExactGraderMatch) {
      logSolved(
        "chemistry",
        chemPuzzle.id,
        check.mhchemString,
        showHint ? 1 : 0
      );
    }
  }

  const activePuzzle = mode === "maths" ? mathsPuzzle : chemPuzzle;
  const activeSolvedRecord = solvedMap[activePuzzle.id];
  const matchedTopic = topics.find((t) => t.slug === activePuzzle.topicSlug);
  const totalSolved = Object.keys(solvedMap).length;

  return (
    <div className="space-y-5">
      {/* Header & Mode Switcher */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              <Scale className="h-3.5 w-3.5" />
              <span>Balance the Scale • Maths Equations &amp; Chemistry</span>
            </div>
            <h2 className="text-xl font-extrabold text-slate-900 dark:text-slate-100">
              Keep Both Pans in Equilibrium
            </h2>
            <p className="max-w-2xl text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              In <strong>Maths</strong>, tap inverse operations that act on both sides
              simultaneously until <code className="font-mono font-bold">x</code> stands
              alone. In <strong>Chemistry</strong>, tune reactant &amp; product coefficients
              until every atom balances — verified by Keystage&apos;s{" "}
              <code className="font-mono">mhchem</code> grader!
            </p>
          </div>

          {totalSolved > 0 && (
            <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-100 px-3 py-1.5 text-xs font-bold text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300">
              <Trophy className="h-3.5 w-3.5" />
              {totalSolved} balanced
            </span>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3.5 dark:border-slate-800">
          <div className="inline-flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => {
                setMode("maths");
                setShowHint(false);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                mode === "maths"
                  ? "bg-indigo-600 text-white shadow-2xs"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-300"
              }`}
            >
              <Sigma className="h-3.5 w-3.5" />
              Maths Equations ({MATHS_BALANCE_PUZZLES.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("chemistry");
                setShowHint(false);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                mode === "chemistry"
                  ? "bg-emerald-600 text-white shadow-2xs"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-300"
              }`}
            >
              <FlaskConical className="h-3.5 w-3.5" />
              Chemistry Stoichiometry ({CHEM_BALANCE_PUZZLES.length})
            </button>
          </div>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        {/* MAIN SCALE WORKSPACE */}
        <div className="space-y-4 lg:col-span-2">
          {/* MODE A: MATHS EQUATION BALANCE */}
          {mode === "maths" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="rounded-md bg-indigo-100 px-2 py-0.5 text-[11px] font-bold text-indigo-800 dark:bg-indigo-500/20 dark:text-indigo-200">
                    Tier {mathsPuzzle.tier} • Y{mathsPuzzle.yearGroup}
                  </span>
                  <h3 className="mt-1 text-base font-extrabold text-slate-900 dark:text-slate-100">
                    {mathsPuzzle.title}:{" "}
                    <span className="font-mono text-indigo-700 dark:text-indigo-300">
                      {formatFullEquation(mathsPuzzle.initial)}
                    </span>
                  </h3>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleUndoMaths}
                    disabled={history.length <= 1 || mathsSolved}
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200 disabled:opacity-40 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <Undo2 className="h-3.5 w-3.5" />
                    Undo
                  </button>
                  <button
                    type="button"
                    onClick={() => loadMathsPuzzle(mathsIdx)}
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset
                  </button>
                </div>
              </div>

              {/* SVG Balance Scale */}
              <div className="mt-3">
                <InteractiveBalanceScaleSvg
                  leftLabel={formatPanSide(currentLinear, "left")}
                  rightLabel={formatPanSide(currentLinear, "right")}
                  leftSub="Left Pan (LHS)"
                  rightSub="Right Pan (RHS)"
                  tiltDeg={0}
                  balanced={true}
                  opBadge={lastOpBadge}
                />
              </div>

              {/* Feedback Pill */}
              <div
                className={`mt-2 rounded-xl px-3.5 py-2.5 text-xs font-semibold ${
                  mathsSolved
                    ? "bg-emerald-100 text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-200"
                    : "bg-indigo-50 text-indigo-900 dark:bg-indigo-500/15 dark:text-indigo-200"
                }`}
              >
                {mathsSolved
                  ? `Solved! ${formatFullEquation(currentLinear)} in ${history.length - 1} step${history.length - 1 === 1 ? "" : "s"}!`
                  : mathsFeedback}
              </div>

              {/* Tactile Operation Chips (Apply to Both Sides!) */}
              {!mathsSolved && (
                <div className="mt-4 space-y-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Tap an Operation to Apply to Both Sides Simultaneously
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {availableOps.map((op) => (
                      <button
                        key={op.id}
                        type="button"
                        onClick={() => handleApplyOp(op)}
                        className="min-h-[48px] min-w-[68px] rounded-xl border-2 border-indigo-200 bg-gradient-to-b from-white to-indigo-50 px-4 py-2 font-mono text-sm font-black text-indigo-900 shadow-2xs transition hover:border-indigo-400 hover:shadow-xs active:scale-95 dark:border-indigo-500/40 dark:from-slate-800 dark:to-indigo-950/50 dark:text-indigo-100"
                      >
                        {op.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Algebraic Working Trail */}
              <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Your Step-by-Step Algebraic Working
                </div>
                <ol className="mt-2 space-y-1.5 font-mono text-xs">
                  {history.map((entry, idx) => (
                    <li
                      key={idx}
                      className="flex items-center justify-between rounded-lg bg-white px-3 py-1.5 shadow-2xs dark:bg-slate-900"
                    >
                      <span className="font-bold text-slate-900 dark:text-slate-100">
                        {formatFullEquation(entry.state)}
                      </span>
                      <span className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                        {entry.opLabel ? `(${entry.opLabel} both sides)` : "Start"}
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          )}

          {/* MODE B: CHEMISTRY STOICHIOMETRY BALANCE */}
          {mode === "chemistry" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200">
                    KS3/GCSE Chemistry • Y{chemPuzzle.yearGroup}
                  </span>
                  <h3 className="mt-1 text-base font-extrabold text-slate-900 dark:text-slate-100">
                    {chemPuzzle.title}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {chemPuzzle.reactionName}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => loadChemPuzzle(chemIdx)}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset
                </button>
              </div>

              {/* SVG Balance Scale tilted by total atom count */}
              <div className="mt-3">
                <InteractiveBalanceScaleSvg
                  leftLabel={`${chemEval.leftTotalAtoms} atoms`}
                  rightLabel={`${chemEval.rightTotalAtoms} atoms`}
                  leftSub="Reactants Pan"
                  rightSub="Products Pan"
                  tiltDeg={chemTiltDeg}
                  balanced={chemEval.isExactGraderMatch}
                />
              </div>

              {/* Interactive Coefficient Steppers */}
              <div className="mt-3 rounded-2xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-950/60">
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  {chemPuzzle.reactants.map((sp, i) => (
                    <div key={`r-${sp.formula}`} className="flex items-center gap-2">
                      <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-2 shadow-2xs dark:border-slate-700 dark:bg-slate-900">
                        <div className="flex flex-col gap-1">
                          <button
                            type="button"
                            disabled={chemEval.isExactGraderMatch || reactantCoeffs[i] >= 8}
                            onClick={() => adjustChemCoeff("reactant", i, 1)}
                            className="flex h-7 w-7 items-center justify-center rounded-md bg-emerald-100 text-emerald-800 hover:bg-emerald-200 disabled:opacity-35 dark:bg-emerald-500/20 dark:text-emerald-200"
                            aria-label={`Increase ${sp.display} coefficient`}
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={chemEval.isExactGraderMatch || reactantCoeffs[i] <= 1}
                            onClick={() => adjustChemCoeff("reactant", i, -1)}
                            className="flex h-7 w-7 items-center justify-center rounded-md bg-slate-100 text-slate-700 hover:bg-slate-200 disabled:opacity-35 dark:bg-slate-800 dark:text-slate-200"
                            aria-label={`Decrease ${sp.display} coefficient`}
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <span className="min-w-[22px] text-center font-mono text-xl font-black text-emerald-700 dark:text-emerald-300">
                          {reactantCoeffs[i]}
                        </span>
                        <span className="pr-1 text-lg font-extrabold text-slate-900 dark:text-white">
                          {sp.display}
                        </span>
                      </div>
                      {i < chemPuzzle.reactants.length - 1 && (
                        <span className="text-lg font-black text-slate-400">+</span>
                      )}
                    </div>
                  ))}

                  <span className="px-1 text-xl font-black text-emerald-600 dark:text-emerald-400">
                    →
                  </span>

                  {chemPuzzle.products.map((sp, i) => (
                    <div key={`p-${sp.formula}`} className="flex items-center gap-2">
                      <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-2 shadow-2xs dark:border-slate-700 dark:bg-slate-900">
                        <div className="flex flex-col gap-1">
                          <button
                            type="button"
                            disabled={chemEval.isExactGraderMatch || productCoeffs[i] >= 8}
                            onClick={() => adjustChemCoeff("product", i, 1)}
                            className="flex h-7 w-7 items-center justify-center rounded-md bg-emerald-100 text-emerald-800 hover:bg-emerald-200 disabled:opacity-35 dark:bg-emerald-500/20 dark:text-emerald-200"
                            aria-label={`Increase ${sp.display} coefficient`}
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={chemEval.isExactGraderMatch || productCoeffs[i] <= 1}
                            onClick={() => adjustChemCoeff("product", i, -1)}
                            className="flex h-7 w-7 items-center justify-center rounded-md bg-slate-100 text-slate-700 hover:bg-slate-200 disabled:opacity-35 dark:bg-slate-800 dark:text-slate-200"
                            aria-label={`Decrease ${sp.display} coefficient`}
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <span className="min-w-[22px] text-center font-mono text-xl font-black text-emerald-700 dark:text-emerald-300">
                          {productCoeffs[i]}
                        </span>
                        <span className="pr-1 text-lg font-extrabold text-slate-900 dark:text-white">
                          {sp.display}
                        </span>
                      </div>
                      {i < chemPuzzle.products.length - 1 && (
                        <span className="text-lg font-black text-slate-400">+</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Per-Element Atom Ledger */}
              <div className="mt-4 grid gap-2 sm:grid-cols-3">
                {chemEval.elements.map((el) => (
                  <div
                    key={el.symbol}
                    className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-bold ${
                      el.balanced
                        ? "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-950/30 dark:text-emerald-200"
                        : ELEMENT_COLORS[el.symbol] ??
                          "border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    }`}
                  >
                    <span className="text-sm font-black">{el.symbol}</span>
                    <span className="font-mono">
                      L: {el.left} {el.balanced ? "=" : "≠"} R: {el.right}
                    </span>
                    {el.balanced && (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    )}
                  </div>
                ))}
              </div>

              <div
                className={`mt-3 rounded-xl px-3.5 py-2.5 text-xs font-semibold ${
                  chemEval.isExactGraderMatch
                    ? "bg-emerald-100 text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-200"
                    : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                }`}
              >
                {chemEval.feedback}
              </div>
            </div>
          )}

          {/* Shared Solved / Hint Bar */}
          {(mathsSolved && mode === "maths") ||
          (chemEval.isExactGraderMatch && mode === "chemistry") ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-500/30 dark:bg-emerald-950/30">
              <div>
                <div className="flex items-center gap-1.5 text-sm font-extrabold text-emerald-800 dark:text-emerald-200">
                  <CheckCircle2 className="h-4 w-4" />
                  Perfect Equilibrium!
                </div>
                {activeSolvedRecord && (
                  <p className="mt-0.5 text-xs text-emerald-700 dark:text-emerald-300">
                    {activeSolvedRecord.modalityNote}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() =>
                  mode === "maths"
                    ? loadMathsPuzzle(mathsIdx + 1)
                    : loadChemPuzzle(chemIdx + 1)
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
              >
                Next Scale Puzzle
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <button
                type="button"
                onClick={() => setShowHint((h) => !h)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 dark:bg-amber-500/15 dark:text-amber-200"
              >
                <Lightbulb className="h-3.5 w-3.5" />
                {showHint ? "Hide Strategy Hint" : "Show Strategy Hint"}
              </button>
              {showHint && (
                <p className="mt-2.5 text-xs leading-relaxed text-amber-900 dark:text-amber-200">
                  {activePuzzle.hint}
                </p>
              )}
            </div>
          )}
        </div>

        {/* RIGHT SIDEBAR: Puzzle Selector & Curriculum Link */}
        <aside className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {mode === "maths" ? "Linear Equations" : "Chemical Reactions"}
            </h3>
            <div className="mt-2.5 space-y-1.5">
              {(mode === "maths" ? MATHS_BALANCE_PUZZLES : CHEM_BALANCE_PUZZLES).map(
                (p, idx) => {
                  const isSolved = Boolean(solvedMap[p.id]);
                  const isActive =
                    (mode === "maths" ? mathsIdx : chemIdx) === idx;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() =>
                        mode === "maths"
                          ? loadMathsPuzzle(idx)
                          : loadChemPuzzle(idx)
                      }
                      className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-semibold transition ${
                        isActive
                          ? "bg-emerald-50 text-emerald-900 ring-1 ring-emerald-300 dark:bg-emerald-500/20 dark:text-emerald-200 dark:ring-emerald-500/40"
                          : "text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800"
                      }`}
                    >
                      <span className="flex items-center gap-2 pr-2">
                        {isSolved ? (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                        ) : (
                          <span className="h-2 w-2 shrink-0 rounded-full bg-slate-300 dark:bg-slate-600" />
                        )}
                        <span>{p.title}</span>
                      </span>
                      <span className="shrink-0 text-[10px] text-slate-400">
                        Y{p.yearGroup}
                      </span>
                    </button>
                  );
                }
              )}
            </div>
          </div>

          {matchedTopic && onPracticeTopic && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Linked Curriculum Topic
              </div>
              <div className="mt-1 text-sm font-bold text-slate-900 dark:text-slate-100">
                {matchedTopic.title}
              </div>
              <button
                type="button"
                onClick={() => onPracticeTopic(matchedTopic)}
                className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-500/15 dark:text-indigo-200"
              >
                Open Full Practice
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

"use client";

import { Delete, Keyboard } from "lucide-react";
import type { CheckMode } from "@/lib/types";

interface KeypadKey {
  label: string;
  insert: string;
  latex: string;
}

interface Props {
  checkMode: CheckMode;
  unitHint?: string | null;
  subjectSlug?: string;
  visualMathActive?: boolean;
  onInsert: (latexSnippet: string, plainSnippet?: string) => void;
  onBackspace: () => void;
  onClear: () => void;
  onToggleVirtualKeyboard?: () => void;
  onTogglePlainMode?: () => void;
}

const KEYS_BY_MODE: Record<CheckMode, KeypadKey[]> = {
  numeric: [
    { label: "−", insert: "-", latex: "-" },
    { label: ".", insert: ".", latex: "." },
    { label: "a/b", insert: "/", latex: "\\frac{#@}{#?}" },
    { label: "√", insert: "sqrt(", latex: "\\sqrt{#0}" },
    { label: "°", insert: "°", latex: "^{\\circ}" },
  ],
  simplified_fraction: [
    { label: "a/b", insert: "/", latex: "\\frac{#@}{#?}" },
    { label: "−", insert: "-", latex: "-" },
  ],
  standard_form: [
    { label: "× 10ⁿ", insert: " × 10^", latex: "\\times 10^{#?}" },
    { label: ".", insert: ".", latex: "." },
    { label: "−", insert: "-", latex: "-" },
  ],
  factorised: [
    { label: "x", insert: "x", latex: "x" },
    { label: "(", insert: "(", latex: "(" },
    { label: ")", insert: ")", latex: ")" },
    { label: "+", insert: "+", latex: "+" },
    { label: "−", insert: "-", latex: "-" },
    { label: "x²", insert: "x^2", latex: "x^{2}" },
  ],
  expanded: [
    { label: "x²", insert: "x^2", latex: "x^{2}" },
    { label: "xⁿ", insert: "^", latex: "^{#?}" },
    { label: "x", insert: "x", latex: "x" },
    { label: "+", insert: "+", latex: "+" },
    { label: "−", insert: "-", latex: "-" },
  ],
  algebraic: [
    { label: "x", insert: "x", latex: "x" },
    { label: "y", insert: "y", latex: "y" },
    { label: "n", insert: "n", latex: "n" },
    { label: "a/b", insert: "/", latex: "\\frac{#@}{#?}" },
    { label: "x²", insert: "^2", latex: "^{2}" },
    { label: "(", insert: "(", latex: "(" },
    { label: ")", insert: ")", latex: ")" },
    { label: "+", insert: "+", latex: "+" },
    { label: "−", insert: "-", latex: "-" },
  ],
  ratio: [{ label: ":", insert: ":", latex: ":" }],
  coordinate: [
    { label: "(", insert: "(", latex: "(" },
    { label: ", ", insert: ", ", latex: ", " },
    { label: ")", insert: ")", latex: ")" },
    { label: "−", insert: "-", latex: "-" },
  ],
  inequality: [
    { label: "x", insert: "x", latex: "x" },
    { label: "<", insert: " < ", latex: "<" },
    { label: ">", insert: " > ", latex: ">" },
    { label: "≤", insert: " ≤ ", latex: "\\le " },
    { label: "≥", insert: " ≥ ", latex: "\\ge " },
    { label: "−", insert: "-", latex: "-" },
  ],
  multiple_roots: [
    { label: ", ", insert: ", ", latex: ", " },
    { label: "−", insert: "-", latex: "-" },
    { label: "a/b", insert: "/", latex: "\\frac{#@}{#?}" },
  ],
};

const CHEMISTRY_KEYS: KeypadKey[] = [
  { label: "ce{}", insert: "\\ce{}", latex: "\\ce{#@}" },
  { label: "→", insert: " -> ", latex: "\\rightarrow " },
  { label: "H₂O", insert: "H2O", latex: "\\ce{H2O}" },
];

export function MathKeypad({
  checkMode,
  unitHint,
  subjectSlug,
  visualMathActive = true,
  onInsert,
  onBackspace,
  onClear,
  onToggleVirtualKeyboard,
  onTogglePlainMode,
}: Props) {
  const baseKeys = KEYS_BY_MODE[checkMode] ?? KEYS_BY_MODE.numeric;
  const showChemKeys = subjectSlug === "ks3-science";

  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
          Keys:
        </span>
        {baseKeys.map((k) => (
          <button
            key={k.label}
            type="button"
            onClick={() => onInsert(k.latex, k.insert)}
            className="min-w-[34px] rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-xs font-bold text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-indigo-500 dark:hover:bg-indigo-500/20 dark:hover:text-indigo-200"
          >
            {k.label}
          </button>
        ))}

        {/* Quick unit chip when the question expects a specific SI/measurement unit */}
        {unitHint && unitHint !== "°" && (
          <button
            type="button"
            onClick={() =>
              onInsert(`\\text{ ${unitHint}}`, ` ${unitHint}`)
            }
            className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 font-mono text-xs font-bold text-emerald-800 transition hover:bg-emerald-100 active:scale-95 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-500/25"
            title={`Insert unit ${unitHint}`}
          >
            {unitHint}
          </button>
        )}

        {/* mhchem quick keys for KS3 Science / Chemistry notation */}
        {showChemKeys &&
          CHEMISTRY_KEYS.map((k) => (
            <button
              key={k.label}
              type="button"
              onClick={() => onInsert(k.latex, k.insert)}
              className="rounded-lg border border-sky-200 bg-sky-50 px-2 py-1.5 font-mono text-xs font-bold text-sky-800 transition hover:bg-sky-100 active:scale-95 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300 dark:hover:bg-sky-500/25"
              title="mhchem chemical notation"
            >
              {k.label}
            </button>
          ))}

        <button
          type="button"
          onClick={onBackspace}
          className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-slate-500 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
          aria-label="Backspace"
        >
          <Delete className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={onClear}
          className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-semibold text-slate-500 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
        >
          Clear
        </button>
      </div>

      {/* MathLive Touch Palette & Plain-Text Toggle */}
      <div className="flex items-center gap-1.5">
        {visualMathActive && onToggleVirtualKeyboard && (
          <button
            type="button"
            onClick={onToggleVirtualKeyboard}
            className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50/70 px-2 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300 dark:hover:bg-indigo-500/25"
            title="Open MathLive visual touch keyboard (iPad/tablet)"
          >
            <Keyboard className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Touch Palette</span>
          </button>
        )}
        {onTogglePlainMode && (
          <button
            type="button"
            onClick={onTogglePlainMode}
            className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
          >
            {visualMathActive ? "Plain Text" : "MathLive"}
          </button>
        )}
      </div>
    </div>
  );
}

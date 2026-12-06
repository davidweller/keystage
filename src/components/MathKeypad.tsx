"use client";

import { Delete } from "lucide-react";
import type { CheckMode } from "@/lib/types";

interface Props {
  checkMode: CheckMode;
  onInsert: (snippet: string) => void;
  onBackspace: () => void;
  onClear: () => void;
}

const KEYS_BY_MODE: Record<
  CheckMode,
  Array<{ label: string; insert: string }>
> = {
  numeric: [
    { label: "−", insert: "-" },
    { label: ".", insert: "." },
    { label: "/", insert: "/" },
    { label: "°", insert: "°" },
  ],
  simplified_fraction: [
    { label: "a/b", insert: "/" },
    { label: "−", insert: "-" },
  ],
  standard_form: [
    { label: "× 10^", insert: " × 10^" },
    { label: ".", insert: "." },
    { label: "−", insert: "-" },
  ],
  factorised: [
    { label: "x", insert: "x" },
    { label: "(", insert: "(" },
    { label: ")", insert: ")" },
    { label: "+", insert: "+" },
    { label: "−", insert: "-" },
  ],
  expanded: [
    { label: "x²", insert: "x^2" },
    { label: "x", insert: "x" },
    { label: "+", insert: "+" },
    { label: "−", insert: "-" },
  ],
  algebraic: [
    { label: "x", insert: "x" },
    { label: "y", insert: "y" },
    { label: "n", insert: "n" },
    { label: "(", insert: "(" },
    { label: ")", insert: ")" },
    { label: "/", insert: "/" },
    { label: "+", insert: "+" },
    { label: "−", insert: "-" },
  ],
  ratio: [{ label: ":", insert: ":" }],
  coordinate: [
    { label: "(", insert: "(" },
    { label: ", ", insert: ", " },
    { label: ")", insert: ")" },
    { label: "−", insert: "-" },
  ],
  inequality: [
    { label: "x", insert: "x" },
    { label: "<", insert: " < " },
    { label: ">", insert: " > " },
    { label: "≤", insert: " ≤ " },
    { label: "≥", insert: " ≥ " },
    { label: "−", insert: "-" },
  ],
  multiple_roots: [
    { label: ", ", insert: ", " },
    { label: "−", insert: "-" },
    { label: "/", insert: "/" },
  ],
};

export function MathKeypad({
  checkMode,
  onInsert,
  onBackspace,
  onClear,
}: Props) {
  const keys = KEYS_BY_MODE[checkMode] ?? KEYS_BY_MODE.numeric;

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="mr-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
        Keys:
      </span>
      {keys.map((k) => (
        <button
          key={k.label}
          type="button"
          onClick={() => onInsert(k.insert)}
          className="min-w-[34px] rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-xs font-bold text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 active:scale-95"
        >
          {k.label}
        </button>
      ))}
      <button
        type="button"
        onClick={onBackspace}
        className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-slate-500 hover:bg-slate-100"
        aria-label="Backspace"
      >
        <Delete className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={onClear}
        className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-semibold text-slate-500 hover:bg-slate-100"
      >
        Clear
      </button>
    </div>
  );
}

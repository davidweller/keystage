"use client";

import { useState } from "react";
import { ArrowDownToLine, Calculator, Delete } from "lucide-react";
import { evaluateScientificExpression } from "@/lib/math/calc";

interface Props {
  onInsertResult: (value: string) => void;
}

const SCI_KEYS = [
  { label: "sin(", insert: "sin(" },
  { label: "cos(", insert: "cos(" },
  { label: "tan(", insert: "tan(" },
  { label: "√(", insert: "√(" },
  { label: "π", insert: "π" },
  { label: "x²", insert: "^2" },
  { label: "(", insert: "(" },
  { label: ")", insert: ")" },
];

const NUM_KEYS = [
  "7", "8", "9", "÷",
  "4", "5", "6", "×",
  "1", "2", "3", "−",
  "0", ".", "^", "+",
];

export function ScientificCalculator({ onInsertResult }: Props) {
  const [expr, setExpr] = useState("");
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function append(token: string) {
    setExpr((prev) => `${prev}${token}`);
    setError(null);
  }

  function handleEvaluate() {
    if (!expr.trim()) return;
    const val = evaluateScientificExpression(expr);
    if (val === null) {
      setError("Check brackets or syntax");
      setResult(null);
      return;
    }
    const clean = Number.isInteger(val) ? String(val) : String(Number(val.toFixed(4)));
    setResult(clean);
    setError(null);
  }

  return (
    <div className="rounded-xl border border-indigo-200 bg-slate-900 p-3.5 text-white shadow-sm dark:border-slate-700">
      <div className="mb-2 flex items-center justify-between text-[11px] text-slate-300">
        <span className="inline-flex items-center gap-1 font-semibold">
          <Calculator className="h-3.5 w-3.5 text-sky-400" />
          KS3 Scientific Calculator
        </span>
        <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300">
          DEG
        </span>
      </div>

      {/* Display */}
      <div className="mb-2.5 rounded-lg bg-slate-950 px-3 py-2 font-mono">
        <div className="min-h-[20px] truncate text-right text-xs text-slate-400">
          {expr || "0"}
        </div>
        <div className="mt-0.5 flex items-center justify-between gap-2">
          {result ? (
            <button
              type="button"
              onClick={() => onInsertResult(result)}
              className="inline-flex items-center gap-1 rounded bg-emerald-600/90 px-2 py-0.5 font-sans text-[10px] font-semibold text-white hover:bg-emerald-500"
            >
              <ArrowDownToLine className="h-3 w-3" />
              Use {result}
            </button>
          ) : (
            <span className="text-[10px] text-rose-400">{error ?? ""}</span>
          )}
          <span className="text-right text-lg font-bold text-white">
            {result ?? "—"}
          </span>
        </div>
      </div>

      {/* Scientific Row */}
      <div className="mb-2 grid grid-cols-4 gap-1.5">
        {SCI_KEYS.map((k) => (
          <button
            key={k.label}
            type="button"
            onClick={() => append(k.insert)}
            className="rounded-lg bg-slate-800 py-1.5 font-mono text-xs font-semibold text-sky-200 hover:bg-slate-700"
          >
            {k.label}
          </button>
        ))}
      </div>

      {/* Numeric Pad + Controls */}
      <div className="grid grid-cols-4 gap-1.5">
        {NUM_KEYS.map((k) => {
          const isOp = ["÷", "×", "−", "+", "^"].includes(k);
          return (
            <button
              key={k}
              type="button"
              onClick={() => append(k)}
              className={`rounded-lg py-2 font-mono text-sm font-bold transition ${
                isOp
                  ? "bg-indigo-700/80 text-white hover:bg-indigo-600"
                  : "bg-slate-800/90 text-slate-100 hover:bg-slate-700"
              }`}
            >
              {k}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => {
            setExpr("");
            setResult(null);
            setError(null);
          }}
          className="rounded-lg bg-rose-700/80 py-2 text-xs font-bold text-white hover:bg-rose-600"
        >
          AC
        </button>
        <button
          type="button"
          onClick={() => setExpr((prev) => prev.slice(0, -1))}
          className="inline-flex items-center justify-center rounded-lg bg-slate-700 py-2 text-slate-200 hover:bg-slate-600"
          aria-label="Backspace"
        >
          <Delete className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={handleEvaluate}
          className="col-span-2 rounded-lg bg-emerald-600 py-2 font-mono text-sm font-extrabold text-white hover:bg-emerald-500"
        >
          =
        </button>
      </div>
    </div>
  );
}

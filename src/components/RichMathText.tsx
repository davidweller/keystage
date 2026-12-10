"use client";

import React from "react";
import { parseRichMathTokens } from "@/lib/math/rich-text";

/**
 * Renders inline math expressions with clean React <sup> and <sub> tags
 * for `^{...}`, `^2`, `_{...}`, and `_1` without raw LaTeX braces.
 */
function renderMathExpression(expr: string, keyPrefix: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const regex = /(\^\{[^}]+\}|\^[a-zA-Z0-9-]|_\{[^}]+\}|_[a-zA-Z0-9])/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = regex.exec(expr)) !== null) {
    if (match.index > lastIndex) {
      parts.push(
        <React.Fragment key={`${keyPrefix}-t-${idx++}`}>
          {expr.slice(lastIndex, match.index)}
        </React.Fragment>
      );
    }
    const token = match[0];
    const isSup = token.startsWith("^");
    const content = token.slice(1).replace(/^\{|\}$/g, "");
    parts.push(
      isSup ? (
        <sup key={`${keyPrefix}-s-${idx++}`} className="text-[0.75em] font-semibold">
          {content}
        </sup>
      ) : (
        <sub key={`${keyPrefix}-b-${idx++}`} className="text-[0.75em] font-semibold">
          {content}
        </sub>
      )
    );
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < expr.length) {
    parts.push(
      <React.Fragment key={`${keyPrefix}-end`}>
        {expr.slice(lastIndex)}
      </React.Fragment>
    );
  }

  return parts;
}

interface Props {
  text: string;
  className?: string;
}

export function RichMathText({ text, className }: Props) {
  const tokens = parseRichMathTokens(text);

  return (
    <span className={className}>
      {tokens.map((tok, i) => {
        if (tok.type === "bold") {
          return (
            <strong key={i} className="font-bold text-slate-900 dark:text-slate-100">
              {tok.value}
            </strong>
          );
        }
        if (tok.type === "math") {
          return (
            <span
              key={i}
              className="mx-0.5 inline-block rounded bg-indigo-50/70 px-1 py-0.5 font-mono text-[0.92em] font-semibold text-indigo-950 dark:bg-indigo-500/20 dark:text-indigo-200"
            >
              {renderMathExpression(tok.value, `m-${i}`)}
            </span>
          );
        }
        return <React.Fragment key={i}>{tok.value}</React.Fragment>;
      })}
    </span>
  );
}

export type RichTextToken =
  | { type: "text"; value: string }
  | { type: "bold"; value: string }
  | { type: "math"; value: string };

/**
 * Formats a raw LaTeX snippet inside `$ ... $` into clean, readable Unicode math notation
 * (e.g. `a^m \times a^n = a^{m+n}` -> `aᵐ × aⁿ = a^(m+n)` or clean superscripts handled by React).
 */
export function formatInlineLatex(raw: string): string {
  let s = raw.trim();

  // Unwrap \text{...}, \mathrm{...}, \mathbf{...}
  s = s.replace(/\\(?:text|mathrm|mathbf|operatorname)\{([^}]*)\}/g, "$1");

  // Fractions: \frac{a}{b} -> (a)/(b) or a/b when simple
  for (let i = 0; i < 3; i++) {
    s = s.replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, (_m, num: string, den: string) => {
      const n = num.trim();
      const d = den.trim();
      const simpleN = /^[a-zA-Z0-9°π]+$/.test(n);
      const simpleD = /^[a-zA-Z0-9°π]+$/.test(d);
      return `${simpleN ? n : `(${n})`}/${simpleD ? d : `(${d})`}`;
    });
  }

  // Roots: \sqrt[n]{x} and \sqrt{x}
  s = s.replace(/\\sqrt\[([^\]]+)\]\{([^{}]+)\}/g, "⁽$1⁾√($2)");
  s = s.replace(/\\sqrt\{([^{}]+)\}/g, (_m, inner: string) =>
    /^[a-zA-Z0-9]+$/.test(inner.trim()) ? `√${inner.trim()}` : `√(${inner.trim()})`
  );

  // Common LaTeX commands -> clean Unicode math symbols
  s = s
    .replace(/\\times/g, "×")
    .replace(/\\cdot/g, "·")
    .replace(/\\div/g, "÷")
    .replace(/\\pm/g, "±")
    .replace(/\\le\b|\\leq\b/g, "≤")
    .replace(/\\ge\b|\\geq\b/g, "≥")
    .replace(/\\neq\b|\\ne\b/g, "≠")
    .replace(/\\approx\b/g, "≈")
    .replace(/\\rightarrow\b|\\to\b/g, "→")
    .replace(/\\pi\b/g, "π")
    .replace(/\\theta\b/g, "θ")
    .replace(/\\rho\b/g, "ρ")
    .replace(/\\lambda\b/g, "λ")
    .replace(/\\Delta\b/g, "Δ")
    .replace(/\^\{\\circ\}|\^\\circ|\\circ|\\degree/g, "°")
    .replace(/\\left|\\right/g, "")
    .replace(/\\,/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  return s;
}

/**
 * Tokenizes markdown `**bold**` and inline `$math$` spans safely without HTML injection.
 */
export function parseRichMathTokens(input: string): RichTextToken[] {
  const tokens: RichTextToken[] = [];
  const regex = /(\*\*[^*]+\*\*|\$[^$]+\$)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(input)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ type: "text", value: input.slice(lastIndex, match.index) });
    }
    const raw = match[0];
    if (raw.startsWith("**") && raw.endsWith("**")) {
      tokens.push({ type: "bold", value: raw.slice(2, -2) });
    } else if (raw.startsWith("$") && raw.endsWith("$")) {
      tokens.push({ type: "math", value: formatInlineLatex(raw.slice(1, -1)) });
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < input.length) {
    tokens.push({ type: "text", value: input.slice(lastIndex) });
  }

  return tokens;
}

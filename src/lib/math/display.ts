/**
 * Converts simple KS3 LaTeX fragments (e.g. \frac{3}{4}, 4.5 \times 10^{4})
 * into clean human-readable math notation for MCQ cards and summaries.
 */
export function formatMathDisplay(latex: string, unit?: string | null): string {
  const formatted = latex
    .replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, "$1/$2")
    .replace(/\\times/g, "×")
    .replace(/\\div/g, "÷")
    .replace(/\\le/g, "≤")
    .replace(/\\ge/g, "≥")
    .replace(/\\pi/g, "π")
    .replace(/\^\{([^}]+)\}/g, "^$1")
    .replace(/\\left|\\right/g, "")
    .replace(/\s+/g, " ")
    .trim();

  if (unit === "°" && !formatted.includes("°")) {
    return `${formatted}°`;
  }
  return formatted;
}

/**
 * Deterministic Fisher-Yates shuffle keyed by a string seed (e.g. question.id)
 * so MCQ option order stays stable across re-renders without hydration issues.
 */
export function deterministicShuffle<T>(items: readonly T[], seedKey: string): T[] {
  const arr = [...items];
  let hash = 2166136261;
  for (let i = 0; i < seedKey.length; i++) {
    hash ^= seedKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  let state = hash >>> 0;
  const nextRand = () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

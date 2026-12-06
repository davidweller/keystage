/**
 * Generates deterministic Cloze Deletion prompts from declarative KS3 principles
 * (English quotations, Science definitions, Computing/Geography/History facts).
 */

const STOP_WORDS = new Set([
  "about",
  "after",
  "always",
  "because",
  "before",
  "between",
  "cannot",
  "could",
  "during",
  "every",
  "first",
  "found",
  "gives",
  "having",
  "into",
  "means",
  "never",
  "other",
  "shows",
  "since",
  "their",
  "there",
  "these",
  "thing",
  "those",
  "through",
  "under",
  "using",
  "where",
  "which",
  "while",
  "whose",
  "without",
  "would",
]);

export interface ClozeItem {
  before: string;
  answer: string;
  after: string;
  hint: string;
}

export function buildClozeFromRule(ruleText: string): ClozeItem | null {
  const words = [...ruleText.matchAll(/\b[A-Za-z][A-Za-z-]{4,}\b/g)].filter(
    (m) => !STOP_WORDS.has(m[0].toLowerCase())
  );

  if (words.length === 0) return null;

  // Pick the longest informative keyword (deterministic)
  const target = [...words].sort((a, b) => b[0].length - a[0].length)[0];
  const answer = target[0];
  const start = target.index ?? 0;
  const before = ruleText.slice(0, start);
  const after = ruleText.slice(start + answer.length);
  const hint = `${answer[0]}${"_".repeat(Math.max(2, answer.length - 2))}${answer[answer.length - 1]} (${answer.length} letters)`;

  return { before, answer, after, hint };
}

export function checkClozeAnswer(studentInput: string, expected: string): boolean {
  const norm = (s: string) =>
    s
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "");
  return norm(studentInput) === norm(expected);
}

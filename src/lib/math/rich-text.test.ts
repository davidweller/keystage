import { describe, expect, it } from "vitest";
import { formatInlineLatex, parseRichMathTokens } from "./rich-text";

describe("RichMathText Markdown & LaTeX parser", () => {
  it("parses bold and inline LaTeX math spans cleanly", () => {
    const tokens = parseRichMathTokens(
      "**Index laws:** $a^m \\times a^n = a^{m+n}$ and $\\frac{1}{2}$."
    );
    expect(tokens).toEqual([
      { type: "bold", value: "Index laws:" },
      { type: "text", value: " " },
      { type: "math", value: "a^m × a^n = a^{m+n}" },
      { type: "text", value: " and " },
      { type: "math", value: "1/2" },
      { type: "text", value: "." },
    ]);
  });

  it("formats roots, pi, and text commands cleanly", () => {
    expect(formatInlineLatex("\\pi r^2 + \\sqrt{a^2+b^2}")).toBe(
      "π r^2 + √(a^2+b^2)"
    );
    expect(formatInlineLatex("\\text{Area} = \\frac{1}{2}bh")).toBe(
      "Area = 1/2bh"
    );
  });
});

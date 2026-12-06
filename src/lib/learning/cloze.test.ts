import { describe, expect, it } from "vitest";
import { buildClozeFromRule, checkClozeAnswer } from "./cloze";

describe("Cloze deletion builder & matcher", () => {
  it("blanks out the key domain term and verifies case-insensitively", () => {
    const item = buildClozeFromRule(
      "Mitochondria are the site of aerobic respiration releasing energy."
    );
    expect(item).not.toBeNull();
    expect(item!.answer.toLowerCase()).toBe("mitochondria");
    expect(checkClozeAnswer("  Mitochondria ", item!.answer)).toBe(true);
    expect(checkClozeAnswer("ribosomes", item!.answer)).toBe(false);
  });
});

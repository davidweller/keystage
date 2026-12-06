import { describe, expect, it } from "vitest";
import { evaluateScientificExpression } from "./calc";

describe("Safe KS3 scientific calculator evaluator (DEG mode)", () => {
  it("respects BIDMAS and parentheses", () => {
    expect(evaluateScientificExpression("3 + 4 × 2")).toBe(11);
    expect(evaluateScientificExpression("(3 + 4) × 2^2")).toBe(28);
  });

  it("evaluates degrees-mode trigonometry and pi/sqrt cleanly", () => {
    expect(evaluateScientificExpression("10 × sin(30)")).toBeCloseTo(5, 6);
    expect(evaluateScientificExpression("cos(60)")).toBeCloseTo(0.5, 6);
    expect(evaluateScientificExpression("π × 5^2")).toBeCloseTo(78.539816, 4);
    expect(evaluateScientificExpression("√(3^2 + 4^2)")).toBe(5);
  });

  it("rejects division by zero and malformed input safely", () => {
    expect(evaluateScientificExpression("5 / 0")).toBeNull();
    expect(evaluateScientificExpression("2 + * 3")).toBeNull();
    expect(evaluateScientificExpression("alert(1)")).toBeNull();
  });
});

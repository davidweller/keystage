import { describe, expect, it } from "vitest";
import { createDemoReviewStates, createDemoTopics } from "@/lib/demo-data";
import {
  buildMethodTriageRound,
  createTriageAttemptQuestion,
  listMethodTriageCount,
} from "./which-tool";

describe("Which Tool? (Method Triage)", () => {
  const topics = createDemoTopics();
  const reviewStates = createDemoReviewStates(topics);

  it("provides at least 18 curated method-triage prompts across Maths, Science, Geography, and Computing", () => {
    expect(listMethodTriageCount()).toBeGreaterThanOrEqual(18);
  });

  it("builds a mixed 6-card triage round spanning multiple subjects with exactly 1 correct tool per card", () => {
    const round = buildMethodTriageRound({
      topics,
      reviewStates,
      subjectFilter: "mixed",
      seed: 4,
    });

    expect(round.cards.length).toBe(6);
    const subjects = new Set(round.cards.map((c) => c.subjectSlug));
    expect(subjects.size).toBeGreaterThanOrEqual(3);

    for (const card of round.cards) {
      expect(card.choices.length).toBe(4);
      expect(card.choices.filter((c) => c.isCorrect).length).toBe(1);
      expect(card.confusableTopicTitles.length).toBeGreaterThanOrEqual(1);
      expect(card.whyItCracksIt.length).toBeGreaterThan(10);
    }

    // At least one card in a mixed round includes a live solvable template question for "Now solve 1"
    expect(round.cards.some((c) => c.solvableQuestion !== null)).toBe(true);
  });

  it("supports filtering specifically to Geography command-word prompts", () => {
    const geogRound = buildMethodTriageRound({
      topics,
      subjectFilter: "ks3-geography",
      seed: 2,
    });

    expect(geogRound.cards.length).toBeGreaterThanOrEqual(4);
    expect(geogRound.cards.every((c) => c.subjectSlug === "ks3-geography")).toBe(
      true
    );
  });

  it("constructs a valid GeneratedQuestion payload for FSRS logging", () => {
    const round = buildMethodTriageRound({ topics, seed: 9 });
    const q = createTriageAttemptQuestion(round.cards[0], round.id);
    expect(q.prompt_markdown).toContain("Which method/formula cracks this?");
    expect(q.distractors_json.length).toBe(3);
  });
});

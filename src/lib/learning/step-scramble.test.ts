import { describe, expect, it } from "vitest";
import { createDemoReviewStates, createDemoTopics } from "@/lib/demo-data";
import {
  buildLiveMathsDerivationPuzzle,
  buildStepScrambleDeck,
  evaluateScrambleOrder,
  getTopicScramblePuzzle,
  HISTORY_TIMELINES_BY_TOPIC,
  scrambleSteps,
} from "./step-scramble";

describe("Step Scramble (Cross-Subject Sequencer)", () => {
  const topics = createDemoTopics();
  const reviewStates = createDemoReviewStates(topics);

  it("never leaves a 4–5 step puzzle accidentally already in exact order after scrambling", () => {
    const sample = [
      { id: "1", order: 1, text: "First", revealTag: "1" },
      { id: "2", order: 2, text: "Second", revealTag: "2" },
      { id: "3", order: 3, text: "Third", revealTag: "3" },
      { id: "4", order: 4, text: "Fourth", revealTag: "4" },
    ];
    for (let seed = 1; seed <= 25; seed++) {
      const scrambled = scrambleSteps(sample, seed);
      expect(scrambled.length).toBe(4);
      expect(evaluateScrambleOrder(scrambled).isExactOrder).toBe(false);
    }
  });

  it("builds a mixed cross-subject Step Scramble deck spanning Maths, Science, Computing & History", () => {
    const deck = buildStepScrambleDeck({
      topics,
      reviewStates,
      subjectFilter: "mixed",
      seed: 6,
      deckSize: 4,
    });

    expect(deck.puzzles.length).toBe(4);
    const subjects = new Set(deck.puzzles.map((p) => p.subjectSlug));
    expect(subjects.size).toBe(4);

    for (const puzzle of deck.puzzles) {
      expect(puzzle.steps.length).toBeGreaterThanOrEqual(4);
      expect(puzzle.steps.length).toBeLessThanOrEqual(5);
      expect(evaluateScrambleOrder(puzzle.steps).isExactOrder).toBe(true);
      expect(evaluateScrambleOrder(puzzle.scrambledSteps).isExactOrder).toBe(
        false
      );
    }
  });

  it("generates live Maths worked_solution_steps derivations from template-backed topics", () => {
    const parallelTopic = topics.find(
      (t) => t.slug === "y8-maths-angles-parallel-polygons"
    )!;
    const live = buildLiveMathsDerivationPuzzle(parallelTopic, 2, 42);
    expect(live).not.toBeNull();
    expect(live!.source).toBe("live_worked_steps");
    expect(live!.steps.length).toBe(4);
    expect(evaluateScrambleOrder(live!.scrambledSteps).isExactOrder).toBe(false);
  });

  it("includes all 7 TGGS History timelines and Science/Computing processes for topic lookup", () => {
    expect(Object.keys(HISTORY_TIMELINES_BY_TOPIC).length).toBe(7);

    const digestionTopic = topics.find(
      (t) => t.slug === "y8-bio-digestion-health"
    )!;
    const digestionPuzzle = getTopicScramblePuzzle(digestionTopic, 3);
    expect(digestionPuzzle?.title.toLowerCase()).toContain("digestive");

    const tudorsTopic = topics.find((t) => t.slug === "y7-hist-tudors")!;
    const tudorsPuzzle = getTopicScramblePuzzle(tudorsTopic, 3);
    expect(tudorsPuzzle?.source).toBe("history_timeline");
    expect(tudorsPuzzle?.steps[0].revealTag).toBe("1485");
  });
});

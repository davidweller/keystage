import { describe, expect, it } from "vitest";
import { createDemoTopics } from "@/lib/demo-data";
import {
  buildMatchUpBoard,
  canSnapDomino,
  isDominoLoopClosed,
  MATCH_UP_BANK,
} from "./match-up";

describe("Match-Up Dominoes / Memory Pairs ('Wind-Down' Mode)", () => {
  it("covers all 7 KS3 subjects with valid curriculum topic slugs", () => {
    const topics = createDemoTopics();
    const validSlugs = new Set(topics.map((t) => t.slug));
    const subjects = new Set<string>();

    for (const pair of MATCH_UP_BANK) {
      subjects.add(pair.subjectSlug);
      expect(validSlugs.has(pair.topicSlug), `Invalid slug ${pair.topicSlug}`).toBe(
        true
      );
      expect(pair.leftText.length).toBeGreaterThan(0);
      expect(pair.rightText.length).toBeGreaterThan(0);
    }

    expect(subjects.size).toBe(7);
    expect(subjects.has("ks3-maths")).toBe(true);
    expect(subjects.has("ks3-science")).toBe(true);
    expect(subjects.has("ks3-english")).toBe(true);
    expect(subjects.has("ks3-history")).toBe(true);
    expect(subjects.has("ks3-geography")).toBe(true);
    expect(subjects.has("ks3-rpe")).toBe(true);
    expect(subjects.has("ks3-computing")).toBe(true);
  });

  it("builds a mathematically closed looping domino chain and valid memory pairs", () => {
    const board = buildMatchUpBoard({
      subjectFilter: "all",
      yearFilter: "all",
      seed: 42,
      pairCount: 6,
    });

    expect(board.pairs).toHaveLength(6);
    expect(board.memoryCards).toHaveLength(12);
    expect(board.dominoHand).toHaveLength(5);

    // Solve the domino chain greedily and verify it closes back onto starterDomino
    const chain = [board.starterDomino];
    const hand = [...board.dominoHand];

    while (hand.length > 0) {
      const tail = chain[chain.length - 1];
      const matchIdx = hand.findIndex((d) => canSnapDomino(tail, d));
      expect(matchIdx).toBeGreaterThanOrEqual(0);
      chain.push(hand[matchIdx]);
      hand.splice(matchIdx, 1);
    }

    expect(isDominoLoopClosed(chain, board.pairs.length)).toBe(true);
  });
});

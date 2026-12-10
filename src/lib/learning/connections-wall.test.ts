import { describe, expect, it } from "vitest";
import { createDemoTopics } from "@/lib/demo-data";
import { ALL_SUBJECT_SYLLABI } from "@/lib/curriculum";
import { CONNECTIONS_WALL_BANK } from "./connections-wall-bank";
import {
  buildConnectionsWall,
  createWallAttemptQuestion,
  evaluateWallGuess,
  makeGuessKey,
  type WallSubjectFilter,
} from "./connections-wall";

describe("Connections Wall (4×4 Only Connect) Engine", () => {
  const topics = createDemoTopics();

  it("maps every curated bank entry to a valid curriculum topic with >=4 unique concise tiles", () => {
    const syllabusTopicMap = new Map<string, string>();
    for (const s of ALL_SUBJECT_SYLLABI) {
      for (const t of s.topics) {
        syllabusTopicMap.set(t.slug, s.subject.slug);
      }
    }

    expect(CONNECTIONS_WALL_BANK.length).toBeGreaterThanOrEqual(80);

    for (const entry of CONNECTIONS_WALL_BANK) {
      expect(
        syllabusTopicMap.get(entry.topicSlug),
        `Missing or mismatched syllabus topic for ${entry.topicSlug}`
      ).toBe(entry.subjectSlug);
      expect(entry.tiles.length).toBeGreaterThanOrEqual(4);
      const norms = new Set(
        entry.tiles.map((t) => t.text.toLowerCase().trim())
      );
      expect(norms.size).toBe(entry.tiles.length);
      for (const tile of entry.tiles) {
        expect(tile.text.length).toBeGreaterThanOrEqual(3);
        expect(tile.text.length).toBeLessThanOrEqual(48);
      }
    }
  });

  it("builds valid 4×4 walls (4 groups × 4 unique tiles) for all 7 subjects and mixed mode", () => {
    const filters: WallSubjectFilter[] = [
      "mixed",
      "ks3-maths",
      "ks3-science",
      "ks3-computing",
      "ks3-english",
      "ks3-history",
      "ks3-geography",
      "ks3-rpe",
    ];

    for (const subjectFilter of filters) {
      for (const seed of [1, 2, 5]) {
        const wall = buildConnectionsWall({
          topics,
          subjectFilter,
          yearFilter: "all",
          seed,
        });

        expect(wall.groups.length).toBe(4);
        expect(wall.tiles.length).toBe(16);

        // All 16 tile texts must be unique on the board
        const uniqueTexts = new Set(
          wall.tiles.map((t) => t.text.toLowerCase().trim())
        );
        expect(uniqueTexts.size).toBe(16);

        // Every group has 4 distinct tiles pointing to itself
        for (const group of wall.groups) {
          expect(group.tiles.length).toBe(4);
          expect(group.tileIds.length).toBe(4);
          if (subjectFilter !== "mixed") {
            expect(group.subjectSlug).toBe(subjectFilter);
          }
        }
      }
    }
  });

  it("prioritises confusable_with pairs on single-subject walls for discriminative contrast", () => {
    const singleSubjects: WallSubjectFilter[] = [
      "ks3-maths",
      "ks3-science",
      "ks3-computing",
      "ks3-english",
      "ks3-history",
      "ks3-geography",
      "ks3-rpe",
    ];

    for (const subjectFilter of singleSubjects) {
      const wall = buildConnectionsWall({
        topics,
        subjectFilter,
        yearFilter: "all",
        seed: 3,
      });
      expect(
        wall.confusablePairCount,
        `Expected >= 1 confusable_with pair on ${subjectFilter} wall`
      ).toBeGreaterThanOrEqual(1);
    }
  });

  it("spans multiple subjects in Mixed Cross-Subject mode", () => {
    const evenWall = buildConnectionsWall({
      topics,
      subjectFilter: "mixed",
      yearFilter: "all",
      seed: 2,
    });
    const evenSubjects = new Set(evenWall.groups.map((g) => g.subjectSlug));
    expect(evenSubjects.size).toBe(4);

    const oddWall = buildConnectionsWall({
      topics,
      subjectFilter: "mixed",
      yearFilter: "all",
      seed: 3,
    });
    const oddSubjects = new Set(oddWall.groups.map((g) => g.subjectSlug));
    expect(oddSubjects.size).toBeGreaterThanOrEqual(3);
    expect(oddWall.confusablePairCount).toBeGreaterThanOrEqual(1);
  });

  it("gracefully relaxes sparse year filters (e.g. History Year 7) so a full 4×4 wall still builds", () => {
    const wall = buildConnectionsWall({
      topics,
      subjectFilter: "ks3-history",
      yearFilter: 7,
      seed: 1,
    });
    expect(wall.groups.length).toBe(4);
    expect(wall.tiles.length).toBe(16);
    expect(wall.relaxedYearFilter).toBe(true);
    expect(wall.groups.every((g) => g.subjectSlug === "ks3-history")).toBe(true);
  });

  it("evaluates exact solves, duplicate guesses, and one-away confusable traps accurately", () => {
    const wall = buildConnectionsWall({
      topics,
      subjectFilter: "ks3-maths",
      yearFilter: "all",
      seed: 1,
    });

    const pair = wall.confusablePairs[0];
    expect(pair).toBeDefined();

    const groupA = wall.groups.find((g) => g.id === pair.groupAId)!;
    const groupB = wall.groups.find((g) => g.id === pair.groupBId)!;

    // 1. 3 from groupA + 1 from confusable partner groupB -> one_away + isConfusableTrap!
    const oneAwaySelection = [...groupA.tileIds.slice(0, 3), groupB.tileIds[0]];
    const tried = new Set<string>();

    const res1 = evaluateWallGuess({
      selectedTileIds: oneAwaySelection,
      remainingGroups: wall.groups,
      allTiles: wall.tiles,
      previousGuessKeys: tried,
    });
    expect(res1.status).toBe("one_away");
    expect(res1.isConfusableTrap).toBe(true);
    tried.add(res1.guessKey);

    // 2. Re-submitting same 4 tiles in a different order -> already_tried (no life lost!)
    const reversedSelection = [...oneAwaySelection].reverse();
    expect(makeGuessKey(reversedSelection)).toBe(res1.guessKey);
    const resDup = evaluateWallGuess({
      selectedTileIds: reversedSelection,
      remainingGroups: wall.groups,
      allTiles: wall.tiles,
      previousGuessKeys: tried,
    });
    expect(resDup.status).toBe("already_tried");

    // 3. Exact 4 tiles from groupA -> solved!
    const resSolved = evaluateWallGuess({
      selectedTileIds: groupA.tileIds,
      remainingGroups: wall.groups,
      allTiles: wall.tiles,
      previousGuessKeys: tried,
    });
    expect(resSolved.status).toBe("solved");
    expect(resSolved.solvedGroup?.id).toBe(groupA.id);

    // 4. Snapshot builder creates valid GeneratedQuestion
    const q = createWallAttemptQuestion(groupA, wall.id);
    expect(q.primary_skill_slug).toBe(groupA.topicSlug);
    expect(q.command_word).toBe("Categorise");
  });
});

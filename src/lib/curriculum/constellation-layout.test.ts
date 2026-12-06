import { describe, expect, it } from "vitest";
import { ALL_SUBJECT_SYLLABI } from "./index";
import { createDemoTopics } from "@/lib/demo-data";
import {
  buildShortStarLabel,
  computeConstellationLayout,
} from "./constellation-layout";

describe("Constellation Layout Engine", () => {
  const allTopics = createDemoTopics();

  for (const syllabus of ALL_SUBJECT_SYLLABI) {
    const subjectTopics = allTopics.filter(
      (t) => t.subject_slug === syllabus.subject.slug
    );

    for (const orientation of ["horizontal", "vertical"] as const) {
      it(`positions all ${subjectTopics.length} ${syllabus.subject.short_name} stars without overlap (${orientation})`, () => {
        const layout = computeConstellationLayout(
          subjectTopics,
          syllabus.subject.strands,
          orientation
        );

        expect(layout.stars).toHaveLength(subjectTopics.length);
        expect(layout.zones).toHaveLength(3);

        // Verify all stars stay inside canvas bounds
        for (const s of layout.stars) {
          expect(s.x).toBeGreaterThan(20);
          expect(s.x).toBeLessThan(layout.width - 20);
          expect(s.y).toBeGreaterThan(20);
          expect(s.y).toBeLessThan(layout.height - 20);
          expect(s.shortLabel.length).toBeGreaterThan(0);
          expect(s.shortLabel.length).toBeLessThanOrEqual(24);
        }

        // Verify minimum Euclidean separation between every pair of stars (no overlapping nodes)
        for (let i = 0; i < layout.stars.length; i++) {
          for (let j = i + 1; j < layout.stars.length; j++) {
            const a = layout.stars[i];
            const b = layout.stars[j];
            const dist = Math.hypot(a.x - b.x, a.y - b.y);
            expect(
              dist,
              `Collision between "${a.topic.title}" and "${b.topic.title}" (${dist.toFixed(1)}px)`
            ).toBeGreaterThanOrEqual(52);
          }
        }
      });
    }
  }

  it("strips noisy prefixes from star captions cleanly", () => {
    expect(buildShortStarLabel("GCSE Biology 4.1: Cell Biology (AQA)")).toBe(
      "Cell Biology"
    );
    expect(buildShortStarLabel("B1: Cells & Microscopy")).toBe(
      "Cells & Microscopy"
    );
  });
});

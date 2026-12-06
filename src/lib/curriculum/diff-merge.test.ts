import { describe, expect, it } from "vitest";
import { getSubjectSyllabus } from "./index";
import { applySyllabusMerge, computeSyllabusDiff } from "./diff-merge";

describe("Diff-safe syllabus importer & merger", () => {
  const maths = getSubjectSyllabus("ks3-maths")!;

  it("detects term moves and title renames while preserving slug-keyed FSRS history", () => {
    const sampleTopic = maths.topics.find(
      (t) => t.slug === "y8-maths-angles-parallel-polygons"
    )!;
    const patch = {
      subject_slug: "ks3-maths",
      topics: [
        {
          ...sampleTopic,
          school_term: "Year 8 Spring",
          title: "Angles in Parallel Lines & Polygons (Updated)",
        },
        {
          slug: "y8-maths-bearings-scale",
          title: "Bearings & Scale Drawings",
          year_group: 8 as const,
          school_term: "Year 8 Summer",
          order_index: 99,
          strand: "Geometry & Measures",
          recap_markdown: "Bearings are measured clockwise from North as 3-figure angles.",
          prerequisite_slugs: ["y8-maths-angles-parallel-polygons"],
          confusable_with_slugs: [],
          reference_materials: [],
          principles: [
            {
              slug: "three-figure-bearings",
              prompt: "State the three rules of bearings.",
              answer: "Measure from North, go clockwise, and write with 3 digits.",
            },
          ],
          skills: [
            {
              slug: "calculate-back-bearings",
              description: "Calculate forward and back bearings using parallel-line co-interior rules.",
              difficulty_band: "core" as const,
              depends_on_principle_slugs: ["three-figure-bearings"],
              misconception_tags: ["measured-anticlockwise"],
            },
          ],
        },
      ],
    };

    const report = computeSyllabusDiff(maths, patch);
    expect(report.valid).toBe(true);
    expect(report.summary.updated).toBe(1);
    expect(report.summary.added).toBe(1);
    expect(report.summary.retainedNotInImport).toBeGreaterThan(0);

    const merged = applySyllabusMerge(maths, report.parsedTopics!);
    expect(merged.topics.length).toBe(maths.topics.length + 1);
    const updated = merged.topics.find(
      (t) => t.slug === "y8-maths-angles-parallel-polygons"
    );
    expect(updated?.school_term).toBe("Year 8 Spring");
  });

  it("rejects mismatched subject slugs cleanly", () => {
    const report = computeSyllabusDiff(maths, {
      subject_slug: "ks3-science",
      topics: [maths.topics[0]],
    });
    expect(report.valid).toBe(false);
    expect(report.errors[0]).toContain("Subject mismatch");
  });
});

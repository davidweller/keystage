import { describe, expect, it } from "vitest";
import {
  ALL_SUBJECT_SYLLABI,
  validateSubjectSyllabus,
} from "./index";

describe("TGGS KS3 Curriculum Syllabi Integrity", () => {
  it("loads all 7 extracted TGGS KS3 subjects", () => {
    const slugs = ALL_SUBJECT_SYLLABI.map((s) => s.subject.slug);
    expect(slugs).toEqual([
      "ks3-maths",
      "ks3-science",
      "ks3-english",
      "ks3-history",
      "ks3-geography",
      "ks3-computing",
      "ks3-rpe",
    ]);
  });

  for (const syllabus of ALL_SUBJECT_SYLLABI) {
    it(`validates ${syllabus.subject.name} schema, links, DAG, and templates`, () => {
      const result = validateSubjectSyllabus(syllabus);
      expect(result.errors).toEqual([]);
      expect(result.valid).toBe(true);
      expect(result.stats.topics).toBeGreaterThanOrEqual(7);
      expect(result.stats.principles).toBeGreaterThanOrEqual(result.stats.topics);
      expect(result.stats.skills).toBeGreaterThanOrEqual(result.stats.topics);

      // Every subject spans Years 7, 8, and 9
      const years = new Set(syllabus.topics.map((t) => t.year_group));
      expect(years.has(7)).toBe(true);
      expect(years.has(8)).toBe(true);
      expect(years.has(9)).toBe(true);
    });
  }

  it("includes template-backed Maths skills for Pilot v1 interactive practice", () => {
    const maths = ALL_SUBJECT_SYLLABI.find(
      (s) => s.subject.slug === "ks3-maths"
    )!;
    const result = validateSubjectSyllabus(maths);
    expect(result.stats.templateBackedSkills).toBeGreaterThanOrEqual(5);
  });
});

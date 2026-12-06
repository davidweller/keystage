import { z } from "zod";
import {
  SyllabusTopicSchema,
  type SubjectSyllabus,
  type SyllabusTopic,
} from "./schema";

export const SyllabusPatchSchema = z.object({
  subject_slug: z.string().min(1),
  topics: z.array(SyllabusTopicSchema).min(1),
});

export type SyllabusPatch = z.infer<typeof SyllabusPatchSchema>;

export interface TopicDiffItem {
  slug: string;
  title: string;
  year_group: 7 | 8 | 9;
  status: "added" | "updated" | "unchanged" | "retained_not_in_import";
  changes: string[];
  fsrsHistorySafe: boolean;
}

export interface SyllabusDiffReport {
  valid: boolean;
  errors: string[];
  subjectSlug?: string;
  summary: {
    added: number;
    updated: number;
    unchanged: number;
    retainedNotInImport: number;
  };
  items: TopicDiffItem[];
  parsedTopics?: SyllabusTopic[];
}

/**
 * Computes a diff-safe preview between an existing SubjectSyllabus and an incoming
 * JSON import (either a full SubjectSyllabus or a partial SyllabusPatch).
 * Matches strictly by `slug` so student FSRS review history is never orphaned.
 */
export function computeSyllabusDiff(
  existing: SubjectSyllabus,
  rawIncoming: unknown
): SyllabusDiffReport {
  const emptySummary = {
    added: 0,
    updated: 0,
    unchanged: 0,
    retainedNotInImport: 0,
  };

  // Accept either `{ subject: { slug }, topics }` or `{ subject_slug, topics }`
  let subjectSlug: string | null = null;
  let rawTopics: unknown = null;

  if (rawIncoming && typeof rawIncoming === "object") {
    const obj = rawIncoming as Record<string, unknown>;
    if (typeof obj.subject_slug === "string") {
      subjectSlug = obj.subject_slug;
      rawTopics = obj.topics;
    } else if (
      obj.subject &&
      typeof obj.subject === "object" &&
      typeof (obj.subject as Record<string, unknown>).slug === "string"
    ) {
      subjectSlug = (obj.subject as Record<string, unknown>).slug as string;
      rawTopics = obj.topics;
    }
  }

  const parsed = SyllabusPatchSchema.safeParse({
    subject_slug: subjectSlug,
    topics: rawTopics,
  });

  if (!parsed.success) {
    return {
      valid: false,
      errors: parsed.error.issues.map(
        (i) => `${i.path.join(".") || "root"}: ${i.message}`
      ),
      summary: emptySummary,
      items: [],
    };
  }

  if (parsed.data.subject_slug !== existing.subject.slug) {
    return {
      valid: false,
      errors: [
        `Subject mismatch: import is for "${parsed.data.subject_slug}", but selected subject is "${existing.subject.slug}".`,
      ],
      summary: emptySummary,
      items: [],
    };
  }

  const existingBySlug = new Map<string, SyllabusTopic>();
  for (const t of existing.topics) {
    existingBySlug.set(t.slug, t);
  }

  const importedSlugs = new Set<string>();
  const importedYears = new Set<number>();
  const items: TopicDiffItem[] = [];

  for (const incoming of parsed.data.topics) {
    importedSlugs.add(incoming.slug);
    importedYears.add(incoming.year_group);
    const prev = existingBySlug.get(incoming.slug);

    if (!prev) {
      items.push({
        slug: incoming.slug,
        title: incoming.title,
        year_group: incoming.year_group,
        status: "added",
        changes: [
          `New topic (${incoming.school_term}, ${incoming.principles.length} principle(s), ${incoming.skills.length} skill(s))`,
        ],
        fsrsHistorySafe: true,
      });
      continue;
    }

    const changes: string[] = [];
    if (prev.title !== incoming.title) {
      changes.push(`Title: "${prev.title}" → "${incoming.title}"`);
    }
    if (prev.school_term !== incoming.school_term) {
      changes.push(`Term moved: ${prev.school_term} → ${incoming.school_term}`);
    }
    if (prev.order_index !== incoming.order_index) {
      changes.push(`Order: #${prev.order_index} → #${incoming.order_index}`);
    }
    if (prev.strand !== incoming.strand) {
      changes.push(`Strand: ${prev.strand} → ${incoming.strand}`);
    }
    if (prev.recap_markdown !== incoming.recap_markdown) {
      changes.push("Recap card updated");
    }
    const prevSkillSlugs = new Set(prev.skills.map((s) => s.slug));
    const addedSkills = incoming.skills.filter((s) => !prevSkillSlugs.has(s.slug));
    if (addedSkills.length > 0) {
      changes.push(`+${addedSkills.length} new skill(s)`);
    }
    const prevPrincipleSlugs = new Set(prev.principles.map((p) => p.slug));
    const addedPrinciples = incoming.principles.filter(
      (p) => !prevPrincipleSlugs.has(p.slug)
    );
    if (addedPrinciples.length > 0) {
      changes.push(`+${addedPrinciples.length} new principle(s)`);
    }

    items.push({
      slug: incoming.slug,
      title: incoming.title,
      year_group: incoming.year_group,
      status: changes.length > 0 ? "updated" : "unchanged",
      changes,
      fsrsHistorySafe: true,
    });
  }

  // Flag existing topics in the same year group(s) omitted from import — retained safely!
  for (const prev of existing.topics) {
    if (importedYears.has(prev.year_group) && !importedSlugs.has(prev.slug)) {
      items.push({
        slug: prev.slug,
        title: prev.title,
        year_group: prev.year_group,
        status: "retained_not_in_import",
        changes: [
          "Not in import — retained safely so existing FSRS history is never deleted.",
        ],
        fsrsHistorySafe: true,
      });
    }
  }

  return {
    valid: true,
    errors: [],
    subjectSlug: parsed.data.subject_slug,
    summary: {
      added: items.filter((i) => i.status === "added").length,
      updated: items.filter((i) => i.status === "updated").length,
      unchanged: items.filter((i) => i.status === "unchanged").length,
      retainedNotInImport: items.filter(
        (i) => i.status === "retained_not_in_import"
      ).length,
    },
    items,
    parsedTopics: parsed.data.topics,
  };
}

/**
 * Merges validated topics into an existing SubjectSyllabus without dropping
 * unmentioned topics or breaking slug-keyed FSRS review history.
 */
export function applySyllabusMerge(
  existing: SubjectSyllabus,
  incomingTopics: SyllabusTopic[]
): SubjectSyllabus {
  const bySlug = new Map<string, SyllabusTopic>();
  for (const t of existing.topics) {
    bySlug.set(t.slug, t);
  }
  for (const t of incomingTopics) {
    bySlug.set(t.slug, t);
  }
  return {
    ...existing,
    topics: [...bySlug.values()].sort(
      (a, b) => a.year_group - b.year_group || a.order_index - b.order_index
    ),
  };
}

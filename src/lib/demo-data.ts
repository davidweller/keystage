import { State } from "ts-fsrs";
import type {
  ReviewStateRecord,
  UnlockState,
  YearGroup,
} from "@/lib/types";
import type { FlagRecord } from "@/lib/learning/escalation";
import {
  ALL_SUBJECT_SYLLABI,
  type SyllabusPrinciple,
  type SyllabusReferenceMaterial,
  type SyllabusSkill,
} from "@/lib/curriculum";

export interface DemoTopic {
  id: string;
  subject_slug: string;
  subject_name: string;
  slug: string;
  title: string;
  year_group: YearGroup;
  school_term: string;
  order_index: number;
  strand: string;
  gcse_bridge?: boolean;
  unlock_state: UnlockState;
  recap_markdown: string;
  prerequisite_topic_ids: string[];
  confusable_topic_ids: string[];
  reference_materials: SyllabusReferenceMaterial[];
  skill_id: string;
  skill_slug: string;
  skill_description: string;
  skills: SyllabusSkill[];
  template_id: string | null;
  key_principles: Array<{
    slug: string;
    title: string;
    rule: string;
    example: string;
  }>;
  principles: SyllabusPrinciple[];
}

export interface DemoQuestionReport {
  id: string;
  question_id: string;
  skill_title: string;
  reason: string;
  notes: string;
  status: "quarantined" | "fixed" | "dismissed";
  created_at: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;

function defaultUnlockStateForYear8Student(
  yearGroup: YearGroup,
  schoolTerm: string
): UnlockState {
  if (yearGroup === 7) return "unverified";
  if (yearGroup === 9) return "locked";
  // Year 8: Autumn & Spring unlocked; Summer & Module 4 locked (Fog of War)
  const lower = schoolTerm.toLowerCase();
  if (lower.includes("summer") && !lower.includes("spring")) {
    return "locked";
  }
  if (lower.includes("module 4")) {
    return "locked";
  }
  return "unlocked";
}

function topicId(subjectSlug: string, topicSlug: string): string {
  return `${subjectSlug}::${topicSlug}`;
}

function skillId(subjectSlug: string, topicSlug: string, sSlug: string): string {
  return `sk::${subjectSlug}::${topicSlug}::${sSlug}`;
}

export function createDemoTopics(): DemoTopic[] {
  const result: DemoTopic[] = [];

  for (const syllabus of ALL_SUBJECT_SYLLABI) {
    const sSlug = syllabus.subject.slug;
    for (const topic of syllabus.topics) {
      // Pick first template-backed skill as primary if available, else first skill
      const primarySkill =
        topic.skills.find((s) => Boolean(s.template_id)) ?? topic.skills[0];

      result.push({
        id: topicId(sSlug, topic.slug),
        subject_slug: sSlug,
        subject_name: syllabus.subject.short_name,
        slug: topic.slug,
        title: topic.title,
        year_group: topic.year_group,
        school_term: topic.school_term,
        order_index: topic.order_index,
        strand: topic.strand,
        gcse_bridge: topic.gcse_bridge,
        unlock_state: defaultUnlockStateForYear8Student(
          topic.year_group,
          topic.school_term
        ),
        recap_markdown: topic.recap_markdown,
        prerequisite_topic_ids: topic.prerequisite_slugs.map((pre) =>
          topicId(sSlug, pre)
        ),
        confusable_topic_ids: topic.confusable_with_slugs.map((conf) =>
          topicId(sSlug, conf)
        ),
        reference_materials: topic.reference_materials,
        skill_id: skillId(sSlug, topic.slug, primarySkill.slug),
        skill_slug: primarySkill.slug,
        skill_description: primarySkill.description,
        skills: topic.skills,
        template_id: primarySkill.template_id ?? null,
        key_principles: topic.principles.map((p) => ({
          slug: p.slug,
          title: p.prompt,
          rule: p.answer,
          example: p.worked_example ?? "",
        })),
        principles: topic.principles,
      });
    }
  }

  return result;
}

export function createDemoReviewStates(
  topics: DemoTopic[] = createDemoTopics(),
  now = new Date()
): Record<string, ReviewStateRecord> {
  const iso = (offsetDays: number) =>
    new Date(now.getTime() + offsetDays * DAY_MS).toISOString();

  const states: Record<string, ReviewStateRecord> = {};

  for (const topic of topics) {
    // Realistic demo FSRS states for key Pilot v1 Year 8 Maths topics
    if (topic.slug === "y8-maths-angles-parallel-polygons") {
      // Critically overdue -> Rescue Mission candidate (~58% recall on FSRS curve)
      states[topic.skill_id] = {
        id: `rs-${topic.skill_id}`,
        student_id: "demo-student",
        principle_id: null,
        skill_id: topic.skill_id,
        status: "active",
        difficulty_tier: 2,
        fsrs_state: State.Review,
        stability: 1.5,
        difficulty: 5.2,
        reps: 3,
        lapses: 1,
        elapsed_days: 22,
        scheduled_days: 2,
        learning_steps: 0,
        due_date: iso(-20),
        last_review: iso(-22),
      };
      continue;
    }

    if (topic.slug === "y8-maths-algebra-expanding-equations-context") {
      // Strong skill
      states[topic.skill_id] = {
        id: `rs-${topic.skill_id}`,
        student_id: "demo-student",
        principle_id: null,
        skill_id: topic.skill_id,
        status: "active",
        difficulty_tier: 2,
        fsrs_state: State.Review,
        stability: 18,
        difficulty: 4.1,
        reps: 5,
        lapses: 0,
        elapsed_days: 6,
        scheduled_days: 18,
        learning_steps: 0,
        due_date: iso(12),
        last_review: iso(-6),
      };
      continue;
    }

    if (topic.slug === "y8-maths-indices-standard-form") {
      // Active learning skill
      states[topic.skill_id] = {
        id: `rs-${topic.skill_id}`,
        student_id: "demo-student",
        principle_id: null,
        skill_id: topic.skill_id,
        status: "active",
        difficulty_tier: 1,
        fsrs_state: State.Learning,
        stability: 1.2,
        difficulty: 5.0,
        reps: 1,
        lapses: 0,
        elapsed_days: 0,
        scheduled_days: 1,
        learning_steps: 1,
        due_date: iso(0),
        last_review: iso(-1),
      };
      continue;
    }

    states[topic.skill_id] = {
      id: `rs-${topic.skill_id}`,
      student_id: "demo-student",
      principle_id: null,
      skill_id: topic.skill_id,
      status: topic.unlock_state === "unlocked" ? "active" : "unverified",
      difficulty_tier: 1,
      fsrs_state: State.New,
      stability: 0,
      difficulty: 0,
      reps: 0,
      lapses: 0,
      elapsed_days: 0,
      scheduled_days: 0,
      learning_steps: 0,
      due_date: topic.unlock_state === "locked" ? iso(30) : iso(0),
      last_review: null,
    };
  }

  return states;
}

export const INITIAL_DEMO_FLAGS: FlagRecord[] = [];

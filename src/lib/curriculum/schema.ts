import { z } from "zod";
import { listTemplateIds } from "@/lib/math/templates";

export const TreeLayoutTypeSchema = z.enum([
  "prerequisite_tree",
  "parallel_science",
  "thematic_clusters",
  "timeline_spine",
]);

export type TreeLayoutType = z.infer<typeof TreeLayoutTypeSchema>;

export const SyllabusPrincipleSchema = z.object({
  slug: z.string().min(1),
  prompt: z.string().min(1),
  answer: z.string().min(1),
  worked_example: z.string().optional(),
});

export type SyllabusPrinciple = z.infer<typeof SyllabusPrincipleSchema>;

export const SyllabusSkillSchema = z.object({
  slug: z.string().min(1),
  description: z.string().min(1),
  difficulty_band: z.enum(["foundation", "core", "extension"]).default("core"),
  depends_on_principle_slugs: z.array(z.string()).default([]),
  misconception_tags: z.array(z.string()).default([]),
  template_id: z.string().nullable().optional(),
});

export type SyllabusSkill = z.infer<typeof SyllabusSkillSchema>;

export const SyllabusReferenceMaterialSchema = z.object({
  material_type: z.enum(["set_text", "case_study", "historical_source"]),
  title: z.string().min(1),
  author_or_source: z.string().optional(),
});

export type SyllabusReferenceMaterial = z.infer<
  typeof SyllabusReferenceMaterialSchema
>;

export const SyllabusTopicSchema = z.object({
  slug: z.string().min(1),
  parent_slug: z.string().nullable().optional(),
  title: z.string().min(1),
  year_group: z.union([z.literal(7), z.literal(8), z.literal(9)]),
  school_term: z.string().min(1),
  order_index: z.number().int().positive(),
  strand: z.string().min(1),
  gcse_bridge: z.boolean().optional(),
  recap_markdown: z.string().min(1),
  prerequisite_slugs: z.array(z.string()).default([]),
  confusable_with_slugs: z.array(z.string()).default([]),
  reference_materials: z.array(SyllabusReferenceMaterialSchema).default([]),
  principles: z.array(SyllabusPrincipleSchema).min(1),
  skills: z.array(SyllabusSkillSchema).min(1),
});

export type SyllabusTopic = z.infer<typeof SyllabusTopicSchema>;

export const SubjectSyllabusSchema = z.object({
  subject: z.object({
    slug: z.string().min(1),
    name: z.string().min(1),
    short_name: z.string().min(1),
    tree_layout_type: TreeLayoutTypeSchema,
    phase: z.enum(["pilot_v1", "phase_2"]),
    school: z.string().default("TGGS"),
    description: z.string().min(1),
    strands: z.array(z.string().min(1)).min(1),
    sources: z.array(z.string().min(1)).default([]),
  }),
  topics: z.array(SyllabusTopicSchema).min(1),
});

export type SubjectSyllabus = z.infer<typeof SubjectSyllabusSchema>;

export interface SyllabusValidationResult {
  valid: boolean;
  errors: string[];
  stats: {
    topics: number;
    principles: number;
    skills: number;
    prerequisiteLinks: number;
    confusableLinks: number;
    templateBackedSkills: number;
  };
}

/**
 * Validates both schema shape and graph integrity (no dangling slugs,
 * no self-links, no prerequisite cycles, valid template IDs).
 */
export function validateSubjectSyllabus(
  raw: unknown
): SyllabusValidationResult {
  const parsed = SubjectSyllabusSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      valid: false,
      errors: parsed.error.issues.map(
        (i) => `${i.path.join(".")}: ${i.message}`
      ),
      stats: {
        topics: 0,
        principles: 0,
        skills: 0,
        prerequisiteLinks: 0,
        confusableLinks: 0,
        templateBackedSkills: 0,
      },
    };
  }

  const data = parsed.data;
  const errors: string[] = [];
  const topicSlugs = new Set<string>();
  const validTemplates = new Set(listTemplateIds());

  for (const topic of data.topics) {
    if (topicSlugs.has(topic.slug)) {
      errors.push(`Duplicate topic slug: ${topic.slug}`);
    }
    topicSlugs.add(topic.slug);

    if (!data.subject.strands.includes(topic.strand)) {
      errors.push(
        `Topic ${topic.slug} has strand "${topic.strand}" not listed in subject.strands`
      );
    }
  }

  let principlesCount = 0;
  let skillsCount = 0;
  let prerequisiteLinks = 0;
  let confusableLinks = 0;
  let templateBackedSkills = 0;

  // Build adjacency map for prerequisite cycle detection (topic -> prerequisites)
  const prereqGraph = new Map<string, string[]>();

  for (const topic of data.topics) {
    if (topic.parent_slug) {
      if (topic.parent_slug === topic.slug) {
        errors.push(`Topic ${topic.slug} cannot be its own parent`);
      } else if (!topicSlugs.has(topic.parent_slug)) {
        errors.push(
          `Topic ${topic.slug} references missing parent_slug: ${topic.parent_slug}`
        );
      }
    }

    const prereqs: string[] = [];
    for (const pre of topic.prerequisite_slugs) {
      if (pre === topic.slug) {
        errors.push(`Topic ${topic.slug} has self prerequisite`);
      } else if (!topicSlugs.has(pre)) {
        errors.push(
          `Topic ${topic.slug} references missing prerequisite_slug: ${pre}`
        );
      } else {
        prereqs.push(pre);
        prerequisiteLinks++;
      }
    }
    prereqGraph.set(topic.slug, prereqs);

    for (const conf of topic.confusable_with_slugs) {
      if (conf === topic.slug) {
        errors.push(`Topic ${topic.slug} has self confusable_with link`);
      } else if (!topicSlugs.has(conf)) {
        errors.push(
          `Topic ${topic.slug} references missing confusable_with_slug: ${conf}`
        );
      } else {
        confusableLinks++;
      }
    }

    const principleSlugs = new Set<string>();
    for (const p of topic.principles) {
      if (principleSlugs.has(p.slug)) {
        errors.push(
          `Topic ${topic.slug} has duplicate principle slug: ${p.slug}`
        );
      }
      principleSlugs.add(p.slug);
      principlesCount++;
    }

    const skillSlugs = new Set<string>();
    for (const s of topic.skills) {
      if (skillSlugs.has(s.slug)) {
        errors.push(`Topic ${topic.slug} has duplicate skill slug: ${s.slug}`);
      }
      skillSlugs.add(s.slug);
      skillsCount++;

      for (const dep of s.depends_on_principle_slugs) {
        if (!principleSlugs.has(dep)) {
          errors.push(
            `Skill ${topic.slug}/${s.slug} depends on missing principle: ${dep}`
          );
        }
      }

      if (s.template_id) {
        if (!validTemplates.has(s.template_id)) {
          errors.push(
            `Skill ${topic.slug}/${s.slug} references unknown template_id: ${s.template_id}`
          );
        } else {
          templateBackedSkills++;
        }
      }
    }
  }

  // Detect cycles in prerequisite DAG using 3-color DFS
  const color = new Map<string, 0 | 1 | 2>();
  const dfs = (node: string, path: string[]) => {
    color.set(node, 1);
    for (const next of prereqGraph.get(node) ?? []) {
      const state = color.get(next) ?? 0;
      if (state === 1) {
        errors.push(
          `Prerequisite cycle detected: ${[...path, next].join(" -> ")}`
        );
      } else if (state === 0) {
        dfs(next, [...path, next]);
      }
    }
    color.set(node, 2);
  };

  for (const slug of topicSlugs) {
    if ((color.get(slug) ?? 0) === 0) {
      dfs(slug, [slug]);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    stats: {
      topics: data.topics.length,
      principles: principlesCount,
      skills: skillsCount,
      prerequisiteLinks,
      confusableLinks,
      templateBackedSkills,
    },
  };
}

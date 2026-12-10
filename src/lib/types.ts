import { z } from "zod";

export type Role = "parent" | "student";
export type YearGroup = 7 | 8 | 9;
export type UnlockState = "locked" | "unverified" | "unlocked";
export type UnlockedVia =
  | "term_date"
  | "in_class"
  | "test_out"
  | "prerequisite_credit"
  | "parent_override";

export type ReviewStatus = "unverified" | "active" | "paused_flagged";
export type DifficultyTier = 1 | 2 | 3;
export type ConfidenceLevel = "low" | "medium" | "high";

export type ActivityType =
  | "flashcard"
  | "free_response"
  | "mcq"
  | "worked_example"
  | "faded_example"
  | "spot_the_mistake"
  | "be_the_examiner"
  | "method_triage"
  | "step_scramble"
  | "expression_forge"
  | "match_up"
  | "grid_hunt"
  | "balance_scale"
  | "jeopardy"
  | "connections_wall"
  | "five_clue_ladder"
  | "starlight_wager"
  | "rescue_trail"
  | "true_or_trap"
  | "fluency_sprint"
  | "paper_self_check"
  | "mini_quiz"
  | "test_out";

export type CheckMode =
  | "numeric"
  | "algebraic"
  | "factorised"
  | "expanded"
  | "simplified_fraction"
  | "standard_form"
  | "inequality"
  | "coordinate"
  | "ratio"
  | "multiple_roots";

export const AnswerSpecSchema = z.object({
  check_mode: z.enum([
    "numeric",
    "algebraic",
    "factorised",
    "expanded",
    "simplified_fraction",
    "standard_form",
    "inequality",
    "coordinate",
    "ratio",
    "multiple_roots",
  ]),
  expected_latex: z.string().min(1),
  unit: z.string().nullable().optional(),
  require_unit: z.boolean().optional(),
  tolerance: z.number().nonnegative().optional(),
  decimal_places: z.number().int().min(0).max(8).optional(),
  significant_figures: z.number().int().min(1).max(8).optional(),
});

export type AnswerSpec = z.infer<typeof AnswerSpecSchema>;

export const WorkedStepSchema = z.object({
  step_number: z.number().int().positive(),
  explanation: z.string().min(1),
  expected_expression: z.string().nullable().optional(),
  /** Used by Spot the Mistake mode */
  flawed_explanation: z.string().optional(),
  is_flawed_step: z.boolean().optional(),
  mistake_reason: z.string().optional(),
});

export type WorkedStep = z.infer<typeof WorkedStepSchema>;

export const DistractorSchema = z.object({
  latex: z.string().min(1),
  misconception_tag: z.string().min(1).optional(),
  feedback: z.string().optional(),
});

export type Distractor = z.infer<typeof DistractorSchema>;

export const DiagramSpecSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("parallel_lines_transversal"),
    params: z.object({
      given_angle: z.number().min(15).max(165),
      unknown_label: z.string().default("x"),
      relationship: z.enum(["alternate", "corresponding", "co_interior"]),
    }),
  }),
  z.object({
    type: z.literal("straight_line_angles"),
    params: z.object({
      given_angle: z.number().min(15).max(165),
      unknown_label: z.string().default("x"),
    }),
  }),
  z.object({
    type: z.literal("right_triangle"),
    params: z.object({
      base_label: z.string().min(1),
      height_label: z.string().min(1),
      hypotenuse_label: z.string().min(1),
    }),
  }),
]);

export type DiagramSpec = z.infer<typeof DiagramSpecSchema>;

export const GeneratedQuestionSchema = z.object({
  id: z.string().optional(),
  primary_skill_slug: z.string().min(1),
  secondary_skill_slugs: z.array(z.string()).default([]),
  question_type: z.enum([
    "flashcard",
    "free_response",
    "mcq",
    "worked_problem",
    "spot_the_mistake",
  ]),
  difficulty: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  calculator_allowed: z.boolean().default(false),
  command_word: z.string().default("Calculate"),
  mark_value: z.number().int().min(1).max(12).default(1),
  template_id: z.string().nullable().default(null),
  template_params_json: z.record(z.unknown()).nullable().default(null),
  prompt_markdown: z.string().min(1),
  diagram_spec: DiagramSpecSchema.nullable().default(null),
  answer_spec: AnswerSpecSchema,
  worked_solution_steps: z.array(WorkedStepSchema).default([]),
  faded_step_indices: z.array(z.number().int().positive()).default([]),
  distractors_json: z.array(DistractorSchema).default([]),
  hint_principle: z.string().optional(),
  source: z.enum(["ai", "template", "parent", "seed"]).default("template"),
  status: z
    .enum(["draft", "verified_auto", "approved", "quarantined", "retired"])
    .default("verified_auto"),
});

export type GeneratedQuestion = z.infer<typeof GeneratedQuestionSchema>;

export interface ReviewStateRecord {
  id: string;
  student_id: string;
  principle_id: string | null;
  skill_id: string | null;
  status: ReviewStatus;
  difficulty_tier: DifficultyTier;
  fsrs_state: 0 | 1 | 2 | 3;
  stability: number;
  difficulty: number;
  reps: number;
  lapses: number;
  elapsed_days: number;
  scheduled_days: number;
  learning_steps: number;
  due_date: string; // ISO string
  last_review: string | null;
}

export interface AttemptRecord {
  id: string;
  session_id?: string;
  student_id: string;
  question_id: string;
  skill_id: string | null;
  principle_id: string | null;
  rendered_instance_json: {
    prompt_markdown: string;
    expected_latex: string;
    unit?: string | null;
    template_id?: string | null;
    template_params?: Record<string, unknown> | null;
  };
  activity_type: ActivityType;
  answer_given: string;
  hints_used: number;
  correct: boolean;
  confidence?: ConfidenceLevel;
  time_taken_ms: number;
  misconception_tag?: string | null;
  error_label?: "likely_slip" | "likely_misconception" | null;
  error_explanation?: string | null;
  excluded_from_escalation?: boolean;
  created_at: string;
}

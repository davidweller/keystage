import { createServerSupabaseClient } from "./server";
import { isSupabaseConfigured } from "./config";
import type {
  ActivityType,
  ConfidenceLevel,
  ReviewStateRecord,
  UnlockState,
  UnlockedVia,
} from "@/lib/types";

export interface AuthenticatedProfile {
  id: string;
  household_id: string;
  role: "parent" | "student";
  display_name: string;
}

export async function getAuthenticatedProfile(): Promise<AuthenticatedProfile | null> {
  if (!isSupabaseConfigured()) return null;
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data } = await supabase
    .from("profiles")
    .select("id, household_id, role, display_name")
    .eq("id", user.id)
    .maybeSingle();

  if (!data) return null;
  return data as AuthenticatedProfile;
}

export async function fetchStudentStateFromDb(studentId: string) {
  const supabase = await createServerSupabaseClient();

  const [settingsRes, topicStatesRes, reviewStatesRes, flagsRes] =
    await Promise.all([
      supabase
        .from("student_settings")
        .select("daily_time_budget_mins, active_theme, avatar_id")
        .eq("student_id", studentId)
        .maybeSingle(),
      supabase
        .from("student_topic_state")
        .select("unlock_state, topics(slug, subjects(slug))")
        .eq("student_id", studentId),
      supabase
        .from("review_state")
        .select(
          "id, student_id, principle_id, skill_id, status, difficulty_tier, fsrs_state, stability, difficulty, reps, lapses, elapsed_days, scheduled_days, learning_steps, due_date, last_review, skills(slug, topics(slug, subjects(slug)))"
        )
        .eq("student_id", studentId),
      supabase
        .from("flags")
        .select("id, student_id, skill_id, stage, raised_by, status")
        .eq("student_id", studentId)
        .eq("status", "open"),
    ]);

  return {
    settings: settingsRes.data ?? null,
    topicStates: topicStatesRes.data ?? [],
    reviewStates: reviewStatesRes.data ?? [],
    flags: flagsRes.data ?? [],
  };
}

export async function syncAttemptToDb(params: {
  studentId: string;
  skillSlug: string | null;
  reviewState?: ReviewStateRecord;
  activityType: ActivityType;
  answerGiven: string;
  hintsUsed: number;
  correct: boolean;
  confidence?: ConfidenceLevel;
  timeTakenMs: number;
  misconceptionTag?: string | null;
  renderedInstance: Record<string, unknown>;
}): Promise<{ persisted: boolean }> {
  const supabase = await createServerSupabaseClient();

  let dbSkillId: string | null = null;
  if (params.skillSlug) {
    const { data: skillRow } = await supabase
      .from("skills")
      .select("id")
      .eq("slug", params.skillSlug)
      .limit(1)
      .maybeSingle();
    dbSkillId = skillRow?.id ?? null;
  }

  await supabase.from("attempts").insert({
    student_id: params.studentId,
    skill_id: dbSkillId,
    rendered_instance_json: params.renderedInstance,
    activity_type: params.activityType,
    answer_given: params.answerGiven,
    hints_used: params.hintsUsed,
    correct: params.correct,
    confidence: params.confidence ?? null,
    time_taken_ms: Math.round(params.timeTakenMs),
    misconception_tag: params.misconceptionTag ?? null,
  });

  if (dbSkillId && params.reviewState) {
    const rs = params.reviewState;
    await supabase.from("review_state").upsert(
      {
        student_id: params.studentId,
        skill_id: dbSkillId,
        principle_id: null,
        status: rs.status,
        difficulty_tier: rs.difficulty_tier,
        fsrs_state: rs.fsrs_state,
        stability: rs.stability,
        difficulty: rs.difficulty,
        reps: rs.reps,
        lapses: rs.lapses,
        elapsed_days: rs.elapsed_days,
        scheduled_days: rs.scheduled_days,
        learning_steps: rs.learning_steps,
        due_date: rs.due_date,
        last_review: rs.last_review,
      },
      { onConflict: "student_id,skill_id" }
    );
  }

  return { persisted: true };
}

export async function syncTopicUnlockToDb(params: {
  studentId: string;
  topicSlug: string;
  unlockState: UnlockState;
  unlockedVia: UnlockedVia;
}): Promise<{ persisted: boolean }> {
  const supabase = await createServerSupabaseClient();
  const { data: topicRow } = await supabase
    .from("topics")
    .select("id")
    .eq("slug", params.topicSlug)
    .limit(1)
    .maybeSingle();

  if (!topicRow?.id) return { persisted: false };

  await supabase.from("student_topic_state").upsert(
    {
      student_id: params.studentId,
      topic_id: topicRow.id,
      unlock_state: params.unlockState,
      unlocked_via: params.unlockedVia,
    },
    { onConflict: "student_id,topic_id" }
  );

  return { persisted: true };
}

export async function syncStudentSettingsToDb(params: {
  studentId: string;
  dailyBudgetMins: number;
  activeTheme: string;
  avatarId: string;
}): Promise<{ persisted: boolean }> {
  const supabase = await createServerSupabaseClient();
  await supabase.from("student_settings").upsert(
    {
      student_id: params.studentId,
      daily_time_budget_mins: params.dailyBudgetMins,
      active_theme: params.activeTheme,
      avatar_id: params.avatarId,
    },
    { onConflict: "student_id" }
  );
  return { persisted: true };
}

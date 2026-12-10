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

  const { error: insertErr } = await supabase.from("attempts").insert({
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

  // Backwards-compatibility fallback if live DB hasn't yet applied migrations 0005/0006
  const FALLBACK_ACTIVITY_MAP: Partial<Record<ActivityType, ActivityType>> = {
    connections_wall: "mcq",
    be_the_examiner: "spot_the_mistake",
    method_triage: "mcq",
    step_scramble: "worked_example",
  };
  const fallbackActivity = FALLBACK_ACTIVITY_MAP[params.activityType];
  if (insertErr && fallbackActivity && insertErr.code === "23514") {
    await supabase.from("attempts").insert({
      student_id: params.studentId,
      skill_id: dbSkillId,
      rendered_instance_json: {
        ...params.renderedInstance,
        original_activity_type: params.activityType,
      },
      activity_type: fallbackActivity,
      answer_given: params.answerGiven,
      hints_used: params.hintsUsed,
      correct: params.correct,
      confidence: params.confidence ?? null,
      time_taken_ms: Math.round(params.timeTakenMs),
      misconception_tag: params.misconceptionTag ?? null,
    });
  }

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

export async function saveParentAiSettingsToDb(params: {
  apiKey?: string | null;
  monthlyCapGbp: number;
}): Promise<{ persisted: boolean; keyLastFour?: string | null }> {
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("upsert_household_anthropic_key", {
    p_api_key: params.apiKey?.trim() || null,
    p_monthly_cap_gbp: params.monthlyCapGbp,
  });
  if (error) {
    throw new Error(error.message);
  }
  return {
    persisted: true,
    keyLastFour:
      data && typeof data === "object" && "key_last_four" in data
        ? (data.key_last_four as string | null)
        : null,
  };
}

export async function applySyllabusDiffToDb(params: {
  householdId: string;
  subjectSlug: string;
  topics: Array<{
    slug: string;
    title: string;
    year_group: 7 | 8 | 9;
    school_term: string;
    order_index: number;
    principles: Array<{
      slug: string;
      prompt: string;
      answer: string;
      worked_example?: string;
    }>;
    skills: Array<{
      slug: string;
      description: string;
      difficulty_band: string;
      misconception_tags: string[];
    }>;
  }>;
}): Promise<{ persisted: boolean; topicsUpserted: number }> {
  const supabase = await createServerSupabaseClient();
  const { data: subjectRow } = await supabase
    .from("subjects")
    .select("id")
    .eq("household_id", params.householdId)
    .eq("slug", params.subjectSlug)
    .maybeSingle();

  if (!subjectRow?.id) {
    return { persisted: false, topicsUpserted: 0 };
  }

  let topicsUpserted = 0;
  for (const t of params.topics) {
    const { data: topicRow } = await supabase
      .from("topics")
      .upsert(
        {
          subject_id: subjectRow.id,
          slug: t.slug,
          title: t.title,
          year_group: t.year_group,
          school_term: t.school_term,
          order_index: t.order_index,
        },
        { onConflict: "subject_id,slug" }
      )
      .select("id")
      .single();

    if (!topicRow?.id) continue;
    topicsUpserted++;

    for (const p of t.principles) {
      await supabase.from("principles").upsert(
        {
          topic_id: topicRow.id,
          slug: p.slug,
          prompt: p.prompt,
          answer: p.answer,
          worked_example: p.worked_example ?? null,
        },
        { onConflict: "topic_id,slug" }
      );
    }

    for (const s of t.skills) {
      await supabase.from("skills").upsert(
        {
          topic_id: topicRow.id,
          slug: s.slug,
          description: s.description,
          difficulty_band: s.difficulty_band,
          misconception_tags_json: s.misconception_tags,
        },
        { onConflict: "topic_id,slug" }
      );
    }
  }

  return { persisted: true, topicsUpserted };
}

export async function saveApprovedLinksToDb(params: {
  householdId: string;
  subjectSlug: string;
  links: Array<{
    topic_slug: string;
    related_topic_slug: string;
    link_type: "prerequisite" | "confusable_with";
  }>;
}): Promise<{ persisted: boolean; linksSaved: number }> {
  const supabase = await createServerSupabaseClient();
  const { data: subjectRow } = await supabase
    .from("subjects")
    .select("id")
    .eq("household_id", params.householdId)
    .eq("slug", params.subjectSlug)
    .maybeSingle();

  if (!subjectRow?.id) return { persisted: false, linksSaved: 0 };

  const { data: topicRows } = await supabase
    .from("topics")
    .select("id, slug")
    .eq("subject_id", subjectRow.id);

  const idBySlug = new Map<string, string>();
  for (const row of topicRows ?? []) {
    idBySlug.set(row.slug, row.id);
  }

  let linksSaved = 0;
  for (const lnk of params.links) {
    const srcId = idBySlug.get(lnk.topic_slug);
    const relId = idBySlug.get(lnk.related_topic_slug);
    if (!srcId || !relId || srcId === relId) continue;

    const { error } = await supabase.from("topic_links").upsert(
      {
        topic_id: srcId,
        related_topic_id: relId,
        link_type: lnk.link_type,
      },
      { onConflict: "topic_id,related_topic_id,link_type" }
    );
    if (!error) linksSaved++;
  }

  return { persisted: true, linksSaved };
}

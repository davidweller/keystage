import { NextResponse } from "next/server";
import { z } from "zod";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  fetchStudentStateFromDb,
  getAuthenticatedProfile,
  syncAttemptToDb,
  syncStudentSettingsToDb,
  syncTopicUnlockToDb,
} from "@/lib/supabase/repository";

const StateMutationSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("log_attempt"),
    skill_slug: z.string().nullable(),
    activity_type: z.enum([
      "flashcard",
      "free_response",
      "mcq",
      "worked_example",
      "faded_example",
      "spot_the_mistake",
      "be_the_examiner",
      "method_triage",
      "step_scramble",
      "expression_forge",
      "match_up",
      "grid_hunt",
      "balance_scale",
      "jeopardy",
      "connections_wall",
      "five_clue_ladder",
      "starlight_wager",
      "rescue_trail",
      "true_or_trap",
      "fluency_sprint",
      "paper_self_check",
      "mini_quiz",
      "test_out",
    ]),
    answer_given: z.string(),
    hints_used: z.number().int().min(0),
    correct: z.boolean(),
    confidence: z.enum(["low", "medium", "high"]).optional(),
    time_taken_ms: z.number().nonnegative(),
    misconception_tag: z.string().nullable().optional(),
    rendered_instance: z.record(z.unknown()),
    review_state: z.any().optional(),
  }),
  z.object({
    action: z.literal("unlock_topic"),
    topic_slug: z.string().min(1),
    unlock_state: z.enum(["locked", "unverified", "unlocked"]),
    unlocked_via: z.enum([
      "term_date",
      "in_class",
      "test_out",
      "prerequisite_credit",
      "parent_override",
    ]),
  }),
  z.object({
    action: z.literal("update_settings"),
    daily_time_budget_mins: z.number().int().min(5).max(90),
    active_theme: z.string().min(1),
    avatar_id: z.string().min(1),
  }),
]);

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ mode: "demo", authenticated: false });
  }

  const profile = await getAuthenticatedProfile();
  if (!profile) {
    return NextResponse.json({ mode: "supabase", authenticated: false });
  }

  const state = await fetchStudentStateFromDb(profile.id);
  return NextResponse.json({
    mode: "supabase",
    authenticated: true,
    profile,
    ...state,
  });
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ persisted: false, mode: "demo" });
  }

  const profile = await getAuthenticatedProfile();
  if (!profile) {
    return NextResponse.json(
      { persisted: false, error: "Not authenticated" },
      { status: 401 }
    );
  }

  try {
    const body = await request.json();
    const parsed = StateMutationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid state mutation", issues: parsed.error.issues },
        { status: 400 }
      );
    }

    const payload = parsed.data;
    if (payload.action === "log_attempt") {
      const res = await syncAttemptToDb({
        studentId: profile.id,
        skillSlug: payload.skill_slug,
        reviewState: payload.review_state,
        activityType: payload.activity_type,
        answerGiven: payload.answer_given,
        hintsUsed: payload.hints_used,
        correct: payload.correct,
        confidence: payload.confidence,
        timeTakenMs: payload.time_taken_ms,
        misconceptionTag: payload.misconception_tag,
        renderedInstance: payload.rendered_instance,
      });
      return NextResponse.json({ ...res, mode: "supabase" });
    }

    if (payload.action === "unlock_topic") {
      const res = await syncTopicUnlockToDb({
        studentId: profile.id,
        topicSlug: payload.topic_slug,
        unlockState: payload.unlock_state,
        unlockedVia: payload.unlocked_via,
      });
      return NextResponse.json({ ...res, mode: "supabase" });
    }

    const res = await syncStudentSettingsToDb({
      studentId: profile.id,
      dailyBudgetMins: payload.daily_time_budget_mins,
      activeTheme: payload.active_theme,
      avatarId: payload.avatar_id,
    });
    return NextResponse.json({ ...res, mode: "supabase" });
  } catch {
    return NextResponse.json(
      { error: "Failed to persist state to Supabase" },
      { status: 500 }
    );
  }
}

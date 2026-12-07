import { NextResponse } from "next/server";
import { z } from "zod";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  applySyllabusDiffToDb,
  getAuthenticatedProfile,
  saveApprovedLinksToDb,
  saveParentAiSettingsToDb,
} from "@/lib/supabase/repository";
import { SyllabusTopicSchema } from "@/lib/curriculum/schema";

const ParentConfigActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("save_ai_settings"),
    api_key: z.string().optional().nullable(),
    monthly_cap_gbp: z.number().min(0).max(500),
  }),
  z.object({
    action: z.literal("apply_syllabus_diff"),
    subject_slug: z.string().min(1),
    topics: z.array(SyllabusTopicSchema).min(1),
  }),
  z.object({
    action: z.literal("save_approved_links"),
    subject_slug: z.string().min(1),
    links: z
      .array(
        z.object({
          topic_slug: z.string().min(1),
          related_topic_slug: z.string().min(1),
          link_type: z.enum(["prerequisite", "confusable_with"]),
        })
      )
      .min(1),
  }),
]);

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = ParentConfigActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid parent config payload", issues: parsed.error.issues },
        { status: 400 }
      );
    }

    const payload = parsed.data;

    // Validate Anthropic BYOK format if provided (never log or return raw key)
    if (
      payload.action === "save_ai_settings" &&
      payload.api_key &&
      payload.api_key.trim().length > 0 &&
      !payload.api_key.trim().startsWith("sk-ant-")
    ) {
      return NextResponse.json(
        { error: "Anthropic API keys must start with sk-ant-..." },
        { status: 400 }
      );
    }

    if (!isSupabaseConfigured()) {
      return NextResponse.json({
        persisted: false,
        mode: "demo",
        key_last_four:
          payload.action === "save_ai_settings" && payload.api_key?.trim()
            ? payload.api_key.trim().slice(-4)
            : null,
        message:
          "Validated cleanly! Connect Supabase (.env.local) to persist into encrypted Vault / Postgres.",
      });
    }

    const profile = await getAuthenticatedProfile();
    if (!profile || profile.role !== "parent") {
      return NextResponse.json(
        { error: "Parent authentication required" },
        { status: 403 }
      );
    }

    if (payload.action === "save_ai_settings") {
      const res = await saveParentAiSettingsToDb({
        apiKey: payload.api_key,
        monthlyCapGbp: payload.monthly_cap_gbp,
      });
      return NextResponse.json({ ...res, mode: "supabase" });
    }

    if (payload.action === "apply_syllabus_diff") {
      const res = await applySyllabusDiffToDb({
        householdId: profile.household_id,
        subjectSlug: payload.subject_slug,
        topics: payload.topics,
      });
      return NextResponse.json({ ...res, mode: "supabase" });
    }

    const res = await saveApprovedLinksToDb({
      householdId: profile.household_id,
      subjectSlug: payload.subject_slug,
      links: payload.links,
    });
    return NextResponse.json({ ...res, mode: "supabase" });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to save parent configuration",
      },
      { status: 500 }
    );
  }
}

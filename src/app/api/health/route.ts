import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { ALL_SUBJECT_SYLLABI } from "@/lib/curriculum";
import { TEMPLATE_REGISTRY } from "@/lib/math/templates";

export const dynamic = "force-dynamic";

export async function GET() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const supabaseAnonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";
  const supabaseServiceKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "";

  const checks = {
    supabase_url: Boolean(supabaseUrl),
    supabase_anon_key: Boolean(supabaseAnonKey),
    supabase_service_role: Boolean(supabaseServiceKey),
    anthropic_key: Boolean(process.env.ANTHROPIC_API_KEY?.trim()),
    resend_key: Boolean(process.env.RESEND_API_KEY?.trim()),
    digest_to_email: Boolean(process.env.DIGEST_TO_EMAIL?.trim()),
    cron_secret: Boolean(process.env.CRON_SECRET?.trim()),
  };

  const supabaseConfigured = checks.supabase_url && checks.supabase_anon_key;
  let database: {
    reachable: boolean;
    seeded: boolean;
    households_count: number | null;
    subjects_count: number | null;
    topics_count: number | null;
    error?: string;
  } = {
    reachable: false,
    seeded: false,
    households_count: null,
    subjects_count: null,
    topics_count: null,
  };

  if (supabaseConfigured && supabaseServiceKey) {
    try {
      const admin = createClient(supabaseUrl, supabaseServiceKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const [hh, sub, top] = await Promise.all([
        admin.from("households").select("id", { count: "exact", head: true }),
        admin.from("subjects").select("id", { count: "exact", head: true }),
        admin.from("topics").select("id", { count: "exact", head: true }),
      ]);

      const err = hh.error ?? sub.error ?? top.error;
      if (err) {
        database = {
          reachable: false,
          seeded: false,
          households_count: null,
          subjects_count: null,
          topics_count: null,
          error: err.message,
        };
      } else {
        database = {
          reachable: true,
          seeded: (sub.count ?? 0) >= 1 && (top.count ?? 0) >= 30,
          households_count: hh.count ?? 0,
          subjects_count: sub.count ?? 0,
          topics_count: top.count ?? 0,
        };
      }
    } catch (e) {
      database = {
        reachable: false,
        seeded: false,
        households_count: null,
        subjects_count: null,
        topics_count: null,
        error: e instanceof Error ? e.message : "Database probe failed",
      };
    }
  }

  const totalTopics = ALL_SUBJECT_SYLLABI.reduce(
    (sum, s) => sum + s.topics.length,
    0
  );

  return NextResponse.json({
    ok: true,
    mode: supabaseConfigured ? "supabase" : "demo",
    timestamp: new Date().toISOString(),
    checks,
    database,
    curriculum_bundle: {
      subjects: ALL_SUBJECT_SYLLABI.length,
      topics: totalTopics,
      generators: Object.keys(TEMPLATE_REGISTRY).length,
    },
  });
}

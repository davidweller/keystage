import { NextResponse } from "next/server";
import { z } from "zod";
import { buildWeeklyParentDigest } from "@/lib/email/weekly-digest";

const DigestPreviewRequestSchema = z.object({
  student_name: z.string().default("Student"),
  week_label: z.string().default("This Week"),
  attempts: z.array(z.any()).default([]),
  review_states: z.record(z.any()).default({}),
  open_flags: z.array(z.any()).default([]),
  quarantined_count: z.number().int().nonnegative().default(0),
  rescues_completed: z.number().int().nonnegative().default(0),
  send_email: z.boolean().default(false),
});

async function sendViaResend(params: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<{ sent: boolean; provider: string; id?: string; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from =
    process.env.DIGEST_FROM_EMAIL?.trim() ||
    process.env.EMAIL_FROM?.trim() ||
    "Keystage <onboarding@resend.dev>";

  if (!apiKey) {
    return { sent: false, provider: "dry_run" };
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [params.to],
      subject: params.subject,
      html: params.html,
      text: params.text,
    }),
  });

  if (!res.ok) {
    return {
      sent: false,
      provider: "resend",
      error: `Resend HTTP ${res.status}`,
    };
  }

  const data = (await res.json()) as { id?: string };
  return { sent: true, provider: "resend", id: data.id };
}

/**
 * Scheduled weekly digest trigger (Vercel Cron / Supabase pg_cron).
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (secret) {
    const auth = request.headers.get("authorization");
    if (auth !== `Bearer ${secret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const digest = buildWeeklyParentDigest({
    studentName: process.env.STUDENT_DISPLAY_NAME || "Year 8 Student",
    weekLabel: new Date().toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }),
    attempts: [],
    reviewStates: {},
    openFlags: [],
    quarantinedCount: 0,
    rescuesCompleted: 0,
  });

  const toEmail = process.env.DIGEST_TO_EMAIL?.trim();
  const delivery =
    toEmail && process.env.RESEND_API_KEY
      ? await sendViaResend({
          to: toEmail,
          subject: digest.subject,
          html: digest.html,
          text: digest.text,
        })
      : { sent: false, provider: "dry_run" };

  return NextResponse.json({
    ok: true,
    delivery,
    subject: digest.subject,
    metrics: digest.metrics,
  });
}

/**
 * Interactive preview (or live send when Resend env vars are present) from Parent Dashboard.
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = DigestPreviewRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid digest payload", issues: parsed.error.issues },
        { status: 400 }
      );
    }

    const digest = buildWeeklyParentDigest({
      studentName: parsed.data.student_name,
      weekLabel: parsed.data.week_label,
      attempts: parsed.data.attempts,
      reviewStates: parsed.data.review_states,
      openFlags: parsed.data.open_flags,
      quarantinedCount: parsed.data.quarantined_count,
      rescuesCompleted: parsed.data.rescues_completed,
    });

    let delivery: { sent: boolean; provider: string; id?: string; error?: string } =
      { sent: false, provider: "preview" };
    if (parsed.data.send_email && process.env.DIGEST_TO_EMAIL) {
      delivery = await sendViaResend({
        to: process.env.DIGEST_TO_EMAIL,
        subject: digest.subject,
        html: digest.html,
        text: digest.text,
      });
    }

    return NextResponse.json({ digest, delivery });
  } catch {
    return NextResponse.json(
      { error: "Failed to build weekly digest" },
      { status: 500 }
    );
  }
}

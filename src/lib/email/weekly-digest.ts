import { State } from "ts-fsrs";
import type { AttemptRecord, ReviewStateRecord } from "@/lib/types";
import type { FlagRecord } from "@/lib/learning/escalation";

export interface WeeklyDigestInput {
  studentName: string;
  weekLabel: string;
  attempts: AttemptRecord[];
  reviewStates: Record<string, ReviewStateRecord>;
  openFlags: Array<FlagRecord & { topicTitle?: string }>;
  quarantinedCount: number;
  rescuesCompleted: number;
}

export interface WeeklyDigestOutput {
  subject: string;
  text: string;
  html: string;
  metrics: {
    attemptsCount: number;
    activeMinutes: number;
    unassistedAccuracyPct: number | null;
    strongSkillsCount: number;
    rescuesCompleted: number;
    openFlagsCount: number;
    quarantinedCount: number;
    topMisconceptions: Array<{ tag: string; count: number }>;
  };
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Generates a respectful weekly parent digest (PRD §5.3):
 * aggregates progress, strong skills, recurring misconception patterns,
 * and unresolved learning flags — never surfacing private scratchpads or minor slips.
 */
export function buildWeeklyParentDigest(
  input: WeeklyDigestInput
): WeeklyDigestOutput {
  const totalMs = input.attempts.reduce(
    (sum, a) => sum + (a.time_taken_ms || 0),
    0
  );
  const activeMinutes = Math.round(totalMs / 60_000);

  const unassisted = input.attempts.filter(
    (a) =>
      a.hints_used === 0 &&
      a.activity_type !== "worked_example" &&
      a.activity_type !== "faded_example"
  );
  const unassistedAccuracyPct =
    unassisted.length > 0
      ? Math.round(
          (unassisted.filter((a) => a.correct).length / unassisted.length) * 100
        )
      : null;

  const strongSkillsCount = Object.values(input.reviewStates).filter(
    (rs) =>
      rs.status === "active" &&
      rs.fsrs_state === State.Review &&
      rs.stability >= 10
  ).length;

  const misconceptionCounts = new Map<string, number>();
  for (const a of input.attempts) {
    if (a.misconception_tag) {
      misconceptionCounts.set(
        a.misconception_tag,
        (misconceptionCounts.get(a.misconception_tag) ?? 0) + 1
      );
    }
  }
  const topMisconceptions = [...misconceptionCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([tag, count]) => ({ tag, count }));

  const subject = `Keystage Weekly Summary (${input.weekLabel}) — ${input.studentName}`;

  const flagLines =
    input.openFlags.length === 0
      ? ["• None — everything is flowing smoothly!"]
      : input.openFlags.map(
          (f) =>
            `• ${f.topicTitle ?? f.skill_id} (raised by ${f.raised_by}; auto-paused for a quick 5-minute chat)`
        );

  const miscLines =
    topMisconceptions.length === 0
      ? ["• No recurring misconception patterns flagged this week."]
      : topMisconceptions.map((m) => `• ${m.tag} (${m.count}×)`);

  const text = [
    subject,
    "=".repeat(subject.length),
    "",
    `Active practice: ${input.attempts.length} attempts (${activeMinutes} min)`,
    `Unassisted recall accuracy: ${unassistedAccuracyPct !== null ? `${unassistedAccuracyPct}%` : "No unassisted attempts yet"}`,
    `Strong skills in constellation: ${strongSkillsCount}`,
    `Rescue missions completed: ${input.rescuesCompleted}`,
    "",
    "Open Learning Flags (5-min chat queue):",
    ...flagLines,
    "",
    "Recurring Misconception Patterns:",
    ...miscLines,
    "",
    `Question Quality Queue (separate): ${input.quarantinedCount} quarantined item(s).`,
    "",
    "Privacy note: Day-to-day scratchpads and minor slips remain private so revision stays low-pressure.",
  ].join("\n");

  const html = `<!doctype html>
<html lang="en">
  <body style="font-family:system-ui,-apple-system,sans-serif;color:#0f172a;background:#f8fafc;padding:24px;">
    <div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;padding:24px;">
      <p style="margin:0;font-size:12px;font-weight:700;color:#4f46e5;text-transform:uppercase;letter-spacing:.06em;">Keystage Weekly Summary</p>
      <h1 style="margin:6px 0 4px;font-size:20px;">${escapeHtml(input.studentName)} — ${escapeHtml(input.weekLabel)}</h1>
      <p style="margin:0 0 18px;font-size:13px;color:#64748b;">Respectful aggregate oversight — rough scratchpads and minor slips stay private.</p>

      <table style="width:100%;border-collapse:collapse;margin-bottom:20px;font-size:13px;">
        <tr>
          <td style="padding:10px;background:#f1f5f9;border-radius:8px;"><strong>${input.attempts.length}</strong> attempts (${activeMinutes}m)</td>
          <td style="width:8px;"></td>
          <td style="padding:10px;background:#ecfdf5;border-radius:8px;color:#065f46;"><strong>${strongSkillsCount}</strong> Strong skills</td>
          <td style="width:8px;"></td>
          <td style="padding:10px;background:#eef2ff;border-radius:8px;color:#3730a3;"><strong>${unassistedAccuracyPct !== null ? `${unassistedAccuracyPct}%` : "—"}</strong> unassisted</td>
        </tr>
      </table>

      <h2 style="font-size:14px;margin:0 0 8px;">Open Learning Flags (${input.openFlags.length})</h2>
      <ul style="margin:0 0 16px;padding-left:18px;font-size:13px;color:#334155;">
        ${flagLines.map((l) => `<li>${escapeHtml(l.replace(/^•\s*/, ""))}</li>`).join("")}
      </ul>

      <h2 style="font-size:14px;margin:0 0 8px;">Recurring Misconception Patterns</h2>
      <ul style="margin:0 0 16px;padding-left:18px;font-size:13px;color:#334155;">
        ${miscLines.map((l) => `<li>${escapeHtml(l.replace(/^•\s*/, ""))}</li>`).join("")}
      </ul>

      <p style="margin:0;font-size:12px;color:#64748b;">Question Quality Queue: <strong>${input.quarantinedCount}</strong> quarantined item(s) • Rescues completed: <strong>${input.rescuesCompleted}</strong>.</p>
    </div>
  </body>
</html>`;

  return {
    subject,
    text,
    html,
    metrics: {
      attemptsCount: input.attempts.length,
      activeMinutes,
      unassistedAccuracyPct,
      strongSkillsCount,
      rescuesCompleted: input.rescuesCompleted,
      openFlagsCount: input.openFlags.length,
      quarantinedCount: input.quarantinedCount,
      topMisconceptions,
    },
  };
}

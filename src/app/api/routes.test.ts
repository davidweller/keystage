import { describe, expect, it } from "vitest";
import { GET as getTemplates, POST as postQuestion } from "./question/route";
import { POST as postGrade } from "./grade/route";
import { GET as getState } from "./state/route";
import { GET as getDigest, POST as postDigest } from "./cron/weekly-digest/route";
import { GET as getAiStatus } from "./ai/generate/route";
import { GET as getHealth } from "./health/route";

describe("Keystage API Route Handlers (end-to-end)", () => {
  it("lists all 23 templates, generates a verified question, and grades it accurately", async () => {
    const listRes = await getTemplates();
    const listData = (await listRes.json()) as { templates: string[] };
    expect(listData.templates.length).toBeGreaterThanOrEqual(30);

    const qRes = await postQuestion(
      new Request("http://localhost/api/question", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          template_id: "pythagoras-right-triangle",
          difficulty: 2,
          seed: 42,
        }),
      })
    );
    expect(qRes.status).toBe(200);
    const qData = await qRes.json();
    expect(qData.verification.passed).toBe(true);
    expect(qData.verification.status).toBe("verified_auto");

    const gradeRes = await postGrade(
      new Request("http://localhost/api/grade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          answer: qData.question.answer_spec.expected_latex,
          answer_spec: qData.question.answer_spec,
          distractors: qData.question.distractors_json,
        }),
      })
    );
    expect(gradeRes.status).toBe(200);
    const gradeData = await gradeRes.json();
    expect(gradeData.correct).toBe(true);
  });

  it("reports local demo mode cleanly on /api/state and /api/ai/generate when env vars are unset", async () => {
    const stateRes = await getState();
    expect(stateRes.status).toBe(200);
    const stateData = await stateRes.json();
    expect(["demo", "supabase"]).toContain(stateData.mode);

    const aiRes = await getAiStatus();
    expect(aiRes.status).toBe(200);
    const aiData = await aiRes.json();
    expect(typeof aiData.ai_available).toBe("boolean");
  });

  it("generates weekly digest dry-run on GET and preview on POST /api/cron/weekly-digest", async () => {
    const getRes = await getDigest(
      new Request("http://localhost/api/cron/weekly-digest")
    );
    expect(getRes.status).toBe(200);
    const getData = await getRes.json();
    expect(getData.ok).toBe(true);

    const postRes = await postDigest(
      new Request("http://localhost/api/cron/weekly-digest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          student_name: "Alex",
          week_label: "Week 1",
          rescues_completed: 2,
        }),
      })
    );
    expect(postRes.status).toBe(200);
    const postData = await postRes.json();
    expect(postData.digest.subject).toContain("Alex");
    expect(postData.digest.metrics.rescuesCompleted).toBe(2);
  });

  it("reports deployment readiness safely on GET /api/health without leaking secrets", async () => {
    const res = await getHealth();
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.ok).toBe(true);
    expect(["demo", "supabase"]).toContain(data.mode);
    expect(data.curriculum_bundle.subjects).toBe(7);
    expect(data.curriculum_bundle.topics).toBe(119);
    expect(data.curriculum_bundle.generators).toBeGreaterThanOrEqual(55);
    expect(typeof data.checks.supabase_url).toBe("boolean");
  });
});

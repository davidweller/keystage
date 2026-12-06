import { NextResponse } from "next/server";
import { z } from "zod";
import { generateFromTemplate, listTemplateIds } from "@/lib/math/templates";
import { runVerificationGate } from "@/lib/ai/verification-gate";

const QuestionRequestSchema = z.object({
  template_id: z.string(),
  difficulty: z.union([z.literal(1), z.literal(2), z.literal(3)]).default(2),
  seed: z.number().int().optional(),
});

export async function GET() {
  return NextResponse.json({ templates: listTemplateIds() });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = QuestionRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid question request", issues: parsed.error.issues },
        { status: 400 }
      );
    }

    const candidate = generateFromTemplate(
      parsed.data.template_id,
      parsed.data.difficulty,
      parsed.data.seed
    );
    const verified = runVerificationGate(candidate);

    return NextResponse.json({
      question: verified.question ?? candidate,
      verification: {
        passed: verified.passed,
        status: verified.status,
        issues: verified.issues,
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to generate question",
      },
      { status: 400 }
    );
  }
}

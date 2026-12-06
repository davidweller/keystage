import { NextResponse } from "next/server";
import { z } from "zod";
import { AnswerSpecSchema, DistractorSchema } from "@/lib/types";
import { gradeAnswer } from "@/lib/math/grader";

const GradeRequestSchema = z.object({
  answer: z.string(),
  answer_spec: AnswerSpecSchema,
  distractors: z.array(DistractorSchema).optional().default([]),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = GradeRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid grading payload", issues: parsed.error.issues },
        { status: 400 }
      );
    }

    const result = gradeAnswer(
      parsed.data.answer,
      parsed.data.answer_spec,
      parsed.data.distractors
    );
    return NextResponse.json(result);
  } catch {
    return NextResponse.json(
      { error: "Failed to process grading request" },
      { status: 500 }
    );
  }
}

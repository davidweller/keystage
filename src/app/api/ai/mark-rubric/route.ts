import { NextResponse } from "next/server";
import { z } from "zod";
import { markShortWrittenRubric } from "@/lib/ai/claude-client";

const RubricRequestSchema = z.object({
  command_word: z
    .enum(["State", "Describe", "Explain", "Compare", "Evaluate"])
    .default("Explain"),
  mark_value: z.number().int().min(1).max(6).default(2),
  prompt: z.string().min(1),
  mark_scheme_answer: z.string().min(1),
  student_response: z.string().min(1),
  topic_title: z.string().min(1),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = RubricRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid rubric request", issues: parsed.error.issues },
        { status: 400 }
      );
    }

    const outcome = await markShortWrittenRubric({
      commandWord: parsed.data.command_word,
      markValue: parsed.data.mark_value,
      prompt: parsed.data.prompt,
      markSchemeAnswer: parsed.data.mark_scheme_answer,
      studentResponse: parsed.data.student_response,
      topicTitle: parsed.data.topic_title,
    });

    return NextResponse.json(outcome);
  } catch {
    return NextResponse.json(
      { error: "Failed to mark written answer" },
      { status: 500 }
    );
  }
}

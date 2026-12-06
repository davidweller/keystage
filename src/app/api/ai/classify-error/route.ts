import { NextResponse } from "next/server";
import { z } from "zod";
import { classifyNovelError } from "@/lib/ai/claude-client";

const ClassifyErrorSchema = z.object({
  prompt_markdown: z.string().min(1),
  expected_latex: z.string().min(1),
  student_answer: z.string().min(1),
  topic_title: z.string().min(1),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = ClassifyErrorSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid error classification payload", issues: parsed.error.issues },
        { status: 400 }
      );
    }

    const outcome = await classifyNovelError({
      promptMarkdown: parsed.data.prompt_markdown,
      expectedLatex: parsed.data.expected_latex,
      studentAnswer: parsed.data.student_answer,
      topicTitle: parsed.data.topic_title,
    });

    return NextResponse.json(outcome);
  } catch {
    return NextResponse.json(
      { error: "Failed to classify error" },
      { status: 500 }
    );
  }
}

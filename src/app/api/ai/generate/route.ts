import { NextResponse } from "next/server";
import { z } from "zod";
import {
  checkAiAvailability,
  generateVerifiedAiQuestion,
} from "@/lib/ai/claude-client";

const GenerateRequestSchema = z.object({
  topic_title: z.string().min(1),
  skill_slug: z.string().min(1),
  skill_description: z.string().min(1),
  year_group: z.union([z.literal(7), z.literal(8), z.literal(9)]),
  difficulty: z.union([z.literal(1), z.literal(2), z.literal(3)]).default(2),
  syllabus_context: z.string().default("TGGS KS3 Curriculum"),
});

export async function GET() {
  const status = checkAiAvailability({});
  return NextResponse.json({
    ai_available: status.available,
    reason: status.reason ?? null,
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = GenerateRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid AI generation request", issues: parsed.error.issues },
        { status: 400 }
      );
    }

    const result = await generateVerifiedAiQuestion({
      topicTitle: parsed.data.topic_title,
      skillSlug: parsed.data.skill_slug,
      skillDescription: parsed.data.skill_description,
      yearGroup: parsed.data.year_group,
      difficulty: parsed.data.difficulty,
      syllabusContext: parsed.data.syllabus_context,
    });

    return NextResponse.json(result);
  } catch {
    return NextResponse.json(
      { error: "Failed to run AI generation pipeline" },
      { status: 500 }
    );
  }
}

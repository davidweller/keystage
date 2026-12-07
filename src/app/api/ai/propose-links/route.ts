import { NextResponse } from "next/server";
import { z } from "zod";
import { getSubjectSyllabus } from "@/lib/curriculum";
import { proposePass2TopicLinks } from "@/lib/ai/claude-client";

const ProposeLinksSchema = z.object({
  subject_slug: z.string().min(1),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = ProposeLinksSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid subject_slug", issues: parsed.error.issues },
        { status: 400 }
      );
    }

    const syllabus = getSubjectSyllabus(parsed.data.subject_slug);
    if (!syllabus) {
      return NextResponse.json(
        { error: `Unknown subject_slug: ${parsed.data.subject_slug}` },
        { status: 404 }
      );
    }

    const result = await proposePass2TopicLinks({
      subjectName: syllabus.subject.name,
      topics: syllabus.topics.map((t) => ({
        slug: t.slug,
        title: t.title,
        year_group: t.year_group,
        strand: t.strand,
        existing_prerequisites: t.prerequisite_slugs,
        existing_confusables: t.confusable_with_slugs,
      })),
    });

    return NextResponse.json(result);
  } catch {
    return NextResponse.json(
      { error: "Failed to propose Pass-2 topic links" },
      { status: 500 }
    );
  }
}

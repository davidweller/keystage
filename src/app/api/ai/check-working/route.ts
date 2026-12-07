import { NextResponse } from "next/server";
import { z } from "zod";
import { checkScratchpadWorkingVision } from "@/lib/ai/claude-client";

const CheckWorkingSchema = z.object({
  image_data_url: z.string().startsWith("data:image/"),
  prompt_markdown: z.string().min(1),
  expected_latex: z.string().min(1),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = CheckWorkingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid working check request", issues: parsed.error.issues },
        { status: 400 }
      );
    }

    const outcome = await checkScratchpadWorkingVision({
      imageDataUrl: parsed.data.image_data_url,
      promptMarkdown: parsed.data.prompt_markdown,
      expectedLatex: parsed.data.expected_latex,
    });

    return NextResponse.json(outcome);
  } catch {
    return NextResponse.json(
      { error: "Failed to check working image" },
      { status: 500 }
    );
  }
}

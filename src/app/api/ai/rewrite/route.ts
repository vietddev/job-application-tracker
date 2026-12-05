import { NextResponse } from "next/server";
import { z } from "zod";
import { rewriteBullet } from "@/lib/ai/rewrite";
import { TRUTHFULNESS_NOTE } from "@/lib/ats/score";
import { parseMatchDetails } from "@/lib/cv/job-match";
import { readJson, requireApiUser } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { zodMessage } from "@/lib/validators";

const bodySchema = z.object({
  bullet: z.string().trim().min(1, "Add a bullet to rewrite.").max(500, "That bullet is too long."),
  applicationId: z.string().trim().min(1).max(200).optional(),
  keyword: z.string().trim().min(1).max(80).optional(),
});

export async function POST(request: Request) {
  const auth = await requireApiUser();
  if (!auth.user) return auth.response;

  const parsed = bodySchema.safeParse(await readJson(request));
  if (!parsed.success) {
    return NextResponse.json({ error: zodMessage(parsed.error) }, { status: 400 });
  }

  let missingKeywords: string[] = [];
  let usedJobKeywords = false;
  if (parsed.data.applicationId) {
    const application = await prisma.application.findFirst({
      where: { id: parsed.data.applicationId, userId: auth.user.id },
      select: { matchDetails: true },
    });
    if (!application) {
      return NextResponse.json({ error: "Application not found." }, { status: 404 });
    }
    const details = parseMatchDetails(application.matchDetails);
    const missing = details?.missingKeywords ?? [];
    if (parsed.data.keyword) {
      const focused = missing.find(
        (keyword) => keyword.toLowerCase() === parsed.data.keyword?.toLowerCase(),
      );
      missingKeywords = focused ? [focused, ...missing.filter((keyword) => keyword !== focused)].slice(0, 8) : missing.slice(0, 8);
    } else {
      missingKeywords = missing.slice(0, 8);
    }
    usedJobKeywords = missingKeywords.length > 0;
  }

  try {
    const result = await rewriteBullet({
      userId: auth.user.id,
      bullet: parsed.data.bullet,
      missingKeywords,
    });
    if (!result.ok) {
      return NextResponse.json({ ok: false, message: result.message, rewrites: [] });
    }
    return NextResponse.json({
      ok: true,
      rewrites: result.rewrites,
      note: usedJobKeywords
        ? `${TRUTHFULNESS_NOTE} Suggestions may include missing keywords from this job only where they fit.`
        : TRUTHFULNESS_NOTE,
      usedJobKeywords,
    });
  } catch (error) {
    console.error("Rewrite failed:", error instanceof Error ? error.message : "unknown error");
    return NextResponse.json({
      ok: false,
      message: "AI unavailable. The original bullet is unchanged.",
      rewrites: [],
    });
  }
}

import { generateText, Output } from "ai";
import type { z } from "zod";
import { aiAvailable, aiModel } from "@/lib/ai/availability";

export async function generateStructured<T>(schema: z.ZodType<T>, prompt: string): Promise<T | null> {
  if (!aiAvailable()) return null;
  try {
    const result = await generateText({
      model: aiModel(),
      prompt,
      abortSignal: AbortSignal.timeout(20_000),
      output: Output.object({ schema }),
    });
    return result.output;
  } catch (error) {
    console.error("AI request failed:", error instanceof Error ? error.message : "unknown error");
    return null;
  }
}

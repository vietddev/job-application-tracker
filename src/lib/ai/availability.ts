/** Confirmed on the AI Gateway model list. Override with AI_MODEL. */
export const DEFAULT_AI_MODEL = "openai/gpt-4o-mini";

export function aiModel() {
  const configured = process.env.AI_MODEL?.trim();
  return configured || DEFAULT_AI_MODEL;
}

export function aiAvailable() {
  return Boolean(process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN);
}

export const AI_UNAVAILABLE_MESSAGE =
  "AI unavailable. Rewrites need the Vercel AI Gateway. On Vercel this uses OIDC; locally set AI_GATEWAY_API_KEY.";

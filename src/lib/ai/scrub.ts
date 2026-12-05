/** Replace figures the original bullet did not already contain with placeholders. */
export function scrubInventedFigures(original: string, rewrite: string) {
  const allowed = new Set(original.match(/\d+(?:\.\d+)?%?/g) ?? []);
  const cleaned = rewrite.replace(/\d+(?:\.\d+)?%?/g, (match) => {
    if (allowed.has(match)) return match;
    return match.endsWith("%") ? "[X%]" : "[X]";
  });
  return cleaned
    .replace(/\[X%\](?:\s*\[X%\])+/g, "[X%]")
    .replace(/\[X\](?:\s*\[X\])+/g, "[X]")
    .replace(/\s+/g, " ")
    .trim();
}

export function normalizeRewrite(original: string, rewrite: string) {
  let text = scrubInventedFigures(original, rewrite).replace(/^["“”']+|["“”']+$/g, "").trim();
  if (!text) return "";
  text = text.charAt(0).toUpperCase() + text.slice(1);
  return text;
}

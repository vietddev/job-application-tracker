const DEFAULT_PATH = "/dashboard";
const BASE = "http://harbor.local";

/**
 * Only same-origin, relative paths survive. Anything else ("//evil", "/\\evil", "https://…",
 * control characters, or a loop back to /login) falls back to the dashboard.
 */
export function safeRedirectPath(value: string | string[] | null | undefined): string {
  const next = Array.isArray(value) ? value[0] : value;
  if (!next || !next.startsWith("/") || next.startsWith("//")) return DEFAULT_PATH;
  // Browsers treat "\" like "/" and drop tabs and newlines, so "/\evil.com" would leave the site.
  if (/[\\\u0000-\u001f\u007f]/.test(next)) return DEFAULT_PATH;
  let url: URL;
  try {
    url = new URL(next, BASE);
  } catch {
    return DEFAULT_PATH;
  }
  if (url.origin !== BASE || url.pathname.startsWith("//")) return DEFAULT_PATH;
  if (url.pathname === "/login" || url.pathname.startsWith("/login/") || url.pathname === "/signup") return DEFAULT_PATH;
  return url.pathname + url.search + url.hash;
}

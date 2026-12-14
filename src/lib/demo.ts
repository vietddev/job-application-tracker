/** The shared public demo account. Its password is shown on the login page. */
export const DEMO_EMAIL = "demo@harbor.dev";
export const DEMO_PASSWORD = "harbor-demo";

export function isDemoEmail(email: string | null | undefined) {
  return (email ?? "").trim().toLowerCase() === DEMO_EMAIL;
}

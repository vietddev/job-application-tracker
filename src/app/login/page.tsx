import type { Metadata } from "next";
import { AuthForm } from "@/components/auth-form";
import { safeRedirectPath } from "@/lib/safe-redirect";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  return <AuthForm mode="login" nextPath={safeRedirectPath(params.next)} />;
}

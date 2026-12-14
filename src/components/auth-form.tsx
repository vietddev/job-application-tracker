"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { DEMO_EMAIL, DEMO_PASSWORD } from "@/lib/demo";
import { safeRedirectPath } from "@/lib/safe-redirect";
import { useState } from "react";
import { Anchor } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";


export function AuthForm({
  mode,
  nextPath,
}: {
  mode: "login" | "signup";
  nextPath: string;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const isLogin = mode === "login";

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isLogin) {
      if (!confirmPassword) {
        setConfirmError("Confirm your password");
        return;
      }
      if (password !== confirmPassword) {
        setConfirmError("Passwords do not match");
        return;
      }
    }
    setPending(true);
    setError(null);
    const response = await fetch(isLogin ? "/api/auth/login" : "/api/auth/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        isLogin ? { email, password } : { name, email, password, confirmPassword },
      ),
    });
    const data = (await response.json().catch(() => null)) as { error?: string } | null;
    if (!response.ok) {
      setError(data?.error ?? "Something went wrong. Try again.");
      setPending(false);
      return;
    }
    router.push(safeRedirectPath(nextPath));
    router.refresh();
  }

  return (
    <div className="grid min-h-svh lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      <aside className="relative hidden min-h-svh flex-col justify-between overflow-hidden bg-[oklch(0.28_0.045_175)] px-12 py-10 text-[oklch(0.96_0.012_90)] lg:flex">
        <div className="flex items-center gap-2">
          <span className="flex size-9 items-center justify-center rounded-lg bg-white/10">
            <Anchor className="size-4" />
          </span>
          <span className="font-heading text-2xl tracking-tight">Harbor</span>
        </div>
        <div className="max-w-md">
          <p className="font-heading text-4xl leading-tight tracking-tight">
            Every role, from wishlist to offer, in one place.
          </p>
          <p className="mt-4 text-sm leading-6 text-white/75">
            Track where you applied, drag roles across stages, and see whether
            your search is actually moving.
          </p>
        </div>
        <p className="text-xs text-white/60">Your applications stay private to your account.</p>
      </aside>
      <div className="relative flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="absolute top-4 right-4">
          <ThemeToggle />
        </div>
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-2 lg:hidden">
            <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Anchor className="size-4" />
            </span>
            <span className="font-heading text-2xl tracking-tight">Harbor</span>
          </div>
          <h1 className="font-heading text-3xl tracking-tight">
            {isLogin ? "Welcome back" : "Create your account"}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {isLogin
              ? "Log in to pick up your job search where you left it."
              : "A free account is all you need. No company-wide board, just yours."}
          </p>
          <form onSubmit={submit} className="mt-8 space-y-4">
            {!isLogin && (
              <div className="space-y-2">
                <Label htmlFor="name">Name</Label>
                <Input
                  id="name"
                  name="name"
                  autoComplete="name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  className="h-10"
                  required
                />
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="h-10"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                name="password"
                type="password"
                autoComplete={isLogin ? "current-password" : "new-password"}
                value={password}
                onChange={(event) => {
                  const next = event.target.value;
                  setPassword(next);
                  if (confirmError && next === confirmPassword) setConfirmError(null);
                }}
                className="h-10"
                minLength={isLogin ? undefined : 8}
                required
              />
              {!isLogin && (
                <p className="text-xs text-muted-foreground">At least 8 characters.</p>
              )}
            </div>
            {!isLogin && (
              <div className="space-y-2">
                <Label htmlFor="confirmPassword">Confirm password</Label>
                <Input
                  id="confirmPassword"
                  name="confirmPassword"
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(event) => {
                    const next = event.target.value;
                    setConfirmPassword(next);
                    if (confirmError && next === password) setConfirmError(null);
                  }}
                  onBlur={() => {
                    if (!confirmPassword || confirmPassword === password) return;
                    setConfirmError("Passwords do not match");
                  }}
                  className="h-10"
                  aria-invalid={confirmError ? true : undefined}
                  aria-describedby={confirmError ? "confirm-password-error" : undefined}
                  required
                />
                {confirmError && (
                  <p id="confirm-password-error" className="text-sm text-destructive" role="alert">
                    {confirmError}
                  </p>
                )}
              </div>
            )}
            {error && (
              <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
                {error}
              </p>
            )}
            <Button type="submit" className="h-10 w-full" disabled={pending}>
              {pending ? "Please wait…" : isLogin ? "Log in" : "Create account"}
            </Button>
          </form>
          {isLogin && (
            <Button
              type="button"
              variant="outline"
              className="mt-3 h-10 w-full"
              onClick={() => {
                setEmail(DEMO_EMAIL);
                setPassword(DEMO_PASSWORD);
                setError(null);
              }}
            >
              Use the demo account
            </Button>
          )}
          <p className="mt-6 text-sm text-muted-foreground">
            {isLogin ? (
              <>
                New here?{" "}
                <Link href="/signup" className="font-medium text-foreground underline-offset-4 hover:underline">
                  Create an account
                </Link>
              </>
            ) : (
              <>
                Already tracking roles?{" "}
                <Link href="/login" className="font-medium text-foreground underline-offset-4 hover:underline">
                  Log in
                </Link>
              </>
            )}
          </p>
          {isLogin && (
            <p className="mt-4 text-xs leading-5 text-muted-foreground">
              Demo login: {DEMO_EMAIL} / {DEMO_PASSWORD}. A second seeded account,
              sam@harbor.dev, uses the same password and a separate set of applications.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { THEME_COOKIE } from "@/lib/theme";

function subscribe() {
  return () => {};
}

function mountedSnapshot() {
  return true;
}

function serverSnapshot() {
  return false;
}

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(subscribe, mountedSnapshot, serverSnapshot);
  const dark = !mounted || resolvedTheme !== "light";
  const next = dark ? "light" : "dark";

  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      onClick={() => {
        setTheme(next);
        const secure = window.location.protocol === "https:" ? "; Secure" : "";
        document.cookie = `${THEME_COOKIE}=${next}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
      }}
    >
      {dark ? <Sun /> : <Moon />}
    </Button>
  );
}

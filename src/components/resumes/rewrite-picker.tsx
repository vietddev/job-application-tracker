"use client";

import { useState } from "react";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

type RewriteResponse = {
  ok?: boolean;
  rewrites?: string[];
  note?: string;
  message?: string;
  error?: string;
};

export function RewritePicker({
  bullet,
  applicationId,
  keyword,
  label = "Improve",
  onUse,
}: {
  bullet: string;
  applicationId?: string | null;
  keyword?: string;
  label?: string;
  onUse: (text: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [rewrites, setRewrites] = useState<string[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function improve() {
    setOpen(true);
    setPending(true);
    setMessage(null);
    setRewrites([]);
    const response = await fetch("/api/ai/rewrite", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        bullet,
        applicationId: applicationId || undefined,
        keyword,
      }),
    });
    const data = (await response.json().catch(() => null)) as RewriteResponse | null;
    setPending(false);
    if (!response.ok || !data?.ok) {
      setMessage(data?.message ?? data?.error ?? "AI unavailable. The original bullet is unchanged.");
      return;
    }
    setRewrites(data.rewrites ?? []);
    setNote(data.note ?? null);
  }

  if (!open) {
    return (
      <Button type="button" variant="outline" size="xs" onClick={() => void improve()} disabled={!bullet.trim()}>
        <Sparkles />
        {label}
      </Button>
    );
  }

  return (
    <div className="rounded-lg bg-muted/60 p-3 ring-1 ring-foreground/10">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium">Rewrites</p>
        <Button type="button" variant="ghost" size="xs" onClick={() => setOpen(false)}>
          Keep original
        </Button>
      </div>
      {pending && <p className="mt-2 text-sm text-muted-foreground">Writing alternatives…</p>}
      {message && (
        <p className="mt-2 text-sm text-destructive" role="status">
          {message}
        </p>
      )}
      {note && <p className="mt-2 text-xs text-muted-foreground">{note}</p>}
      <ul className="mt-2 space-y-2">
        {rewrites.map((rewrite) => (
          <li key={rewrite} className="rounded-md bg-card p-2 ring-1 ring-foreground/10">
            <p className="text-sm">{rewrite}</p>
            <Button
              type="button"
              size="xs"
              className="mt-2"
              onClick={() => {
                onUse(rewrite);
                setOpen(false);
              }}
            >
              Use this
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}

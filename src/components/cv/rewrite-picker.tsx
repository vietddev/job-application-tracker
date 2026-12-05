"use client";

import { useState } from "react";
import { Check, Copy, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

type RewriteResponse = {
  ok?: boolean;
  rewrites?: string[];
  note?: string;
  message?: string;
  error?: string;
};

export function RewritePicker({ bullet }: { bullet: string }) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [rewrites, setRewrites] = useState<string[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  async function improve() {
    setOpen(true);
    setPending(true);
    setMessage(null);
    setRewrites([]);
    setCopied(null);
    const response = await fetch("/api/ai/rewrite", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bullet }),
    });
    const data = (await response.json().catch(() => null)) as RewriteResponse | null;
    setPending(false);
    if (!response.ok || !data?.ok) {
      setMessage(data?.message ?? data?.error ?? "AI unavailable. The original line is unchanged.");
      return;
    }
    setRewrites(data.rewrites ?? []);
    setNote(data.note ?? null);
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(text);
      toast.success("Copied");
    } catch {
      setMessage("Couldn't copy that rewrite. Select it and copy it yourself.");
    }
  }

  if (!open) {
    return (
      <Button type="button" variant="outline" size="xs" onClick={() => void improve()} disabled={!bullet.trim()}>
        <Sparkles />
        Improve
      </Button>
    );
  }

  return (
    <div className="rounded-lg bg-muted/60 p-3 ring-1 ring-foreground/10">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium">Rewrites you can copy</p>
        <Button type="button" variant="ghost" size="xs" onClick={() => setOpen(false)}>
          Close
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
            <Button type="button" size="xs" variant="outline" className="mt-2" onClick={() => void copy(rewrite)}>
              {copied === rewrite ? <Check /> : <Copy />}
              {copied === rewrite ? "Copied" : "Copy"}
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}

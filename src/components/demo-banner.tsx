"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

/** Shown only to the shared demo account, whose password is public. */
export function DemoBanner() {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  async function reset() {
    setBusy(true);
    const response = await fetch("/api/demo/reset", { method: "POST" }).catch(() => null);
    setBusy(false);
    if (!response?.ok) {
      toast.error("Couldn't reset the demo.");
      return;
    }
    setConfirming(false);
    toast.success("Demo data reset");
    router.refresh();
  }

  return (
    <div className="border-b border-amber-500/30 bg-amber-500/10">
      <div className="mx-auto flex w-full max-w-[1600px] flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 text-sm sm:px-6">
        <p className="flex-1 text-amber-950 dark:text-amber-100">
          Shared demo. Anyone can see or change this data.<span className="hidden sm:inline"> Keep private information out of this account.</span>
        </p>
        <Button type="button" size="sm" variant="outline" onClick={() => setConfirming(true)}>
          Reset demo data
        </Button>
      </div>
      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reset the demo?</AlertDialogTitle>
            <AlertDialogDescription>
              This replaces the demo account’s applications and CVs with the original sample data. Other accounts
              aren’t touched.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <Button type="button" variant="outline" onClick={() => setConfirming(false)} disabled={busy}>
              Cancel
            </Button>
            <Button type="button" variant="destructive" onClick={() => void reset()} disabled={busy}>
              {busy ? "Resetting…" : "Reset demo data"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ApplicationDialog } from "@/components/applications/application-dialog";
import { Board } from "@/components/applications/board";
import { BulkMoveDialog } from "@/components/applications/bulk-move-dialog";
import { TableView } from "@/components/applications/table-view";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { STAGE_META } from "@/lib/stages";
import type { CvSummary } from "@/lib/cv/files";
import type { ApplicationDTO, Stage, ViewMode } from "@/lib/types";
import { cn } from "cn";

export function ApplicationsClient({
  applications,
  cvs,
  view,
  filtered,
  stageFilter,
  exportHref,
  exportAllHref,
  filters,
}: {
  /** Filter panel, shown under the heading so the list isn't pushed below the fold on phones. */
  filters?: React.ReactNode;
  applications: ApplicationDTO[];
  cvs: CvSummary[];
  view: ViewMode;
  filtered: boolean;
  stageFilter: Stage | "";
  exportHref: string;
  exportAllHref: string;
}) {
  const router = useRouter();
  const [items, setItems] = useState(applications);
  const [source, setSource] = useState(applications);
  const [editing, setEditing] = useState<ApplicationDTO | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [pendingDelete, setPendingDelete] = useState<ApplicationDTO | null>(null);
  const [deleting, setDeleting] = useState(false);
  if (source !== applications) {
    setSource(applications);
    setItems(applications);
  }

  function openCreate() {
    setEditing(null);
    setFormKey((key) => key + 1);
    setDialogOpen(true);
  }

  function openEdit(application: ApplicationDTO) {
    setEditing(application);
    setFormKey((key) => key + 1);
    setDialogOpen(true);
  }

  async function move(id: string, stage: Stage) {
    const previous = items;
    setItems((current) => current.map((item) => (item.id === id ? { ...item, stage } : item)));
    const response = await fetch(`/api/applications/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stage }),
    });
    if (!response.ok) {
      setItems(previous);
      toast.error("Couldn't move that application.");
      return;
    }
    toast.success(`Moved to ${STAGE_META[stage].label}`);
    router.refresh();
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    const response = await fetch(`/api/applications/${pendingDelete.id}`, { method: "DELETE" });
    setDeleting(false);
    if (!response.ok) {
      toast.error("Couldn't delete that application.");
      return;
    }
    setPendingDelete(null);
    toast.success("Application deleted");
    router.refresh();
  }

  return (
    <>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-heading text-3xl tracking-tight">Applications</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {items.length === 0
              ? filtered
                ? "Nothing matches these filters."
                : "Add the first role you're tracking."
              : view === "board"
                ? `${items.length} ${items.length === 1 ? "role" : "roles"}. Drag a card into another column to change its stage.`
                : `${items.length} ${items.length === 1 ? "role" : "roles"}. Click a column header to sort.`}
          </p>
        </div>
        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap">
          <Link href="/applications/import" className={cn(buttonVariants({ variant: "outline" }))}>
            Import CSV
          </Link>
          <a
            href={exportHref}
            className={cn(buttonVariants({ variant: "outline" }))}
            title={
              filtered
                ? "Download the applications matching the current search and filters"
                : "Download all applications"
            }
          >
            Export CSV
          </a>
          {filtered ? (
            <a
              href={exportAllHref}
              className={cn(buttonVariants({ variant: "outline" }))}
              title="Download every application, including ones hidden by the current filters"
            >
              Export all
            </a>
          ) : null}
          <BulkMoveDialog applications={items} filtered={filtered} stageFilter={stageFilter} />
          <Button type="button" className={filtered ? "col-span-2" : undefined} onClick={openCreate}>
            New application
          </Button>
        </div>
      </div>

      {filters ? <div className="mb-4">{filters}</div> : null}

      {view === "board" ? (
        items.length === 0 ? (
          <Empty onCreate={openCreate} filtered={filtered} />
        ) : (
          <Board applications={items} onEdit={openEdit} onMove={move} />
        )
      ) : (
        <TableView applications={items} onEdit={openEdit} onDelete={setPendingDelete} />
      )}

      <ApplicationDialog
        open={dialogOpen}
        formKey={formKey}
        application={editing}
        cvs={cvs}
        onOpenChange={setDialogOpen}
        onSaved={() => {
          toast.success(editing ? "Application updated" : "Application added");
          router.refresh();
        }}
        onUpdated={(application) => {
          setItems((current) => current.map((item) => (item.id === application.id ? application : item)));
          setEditing(application);
        }}
        onDelete={setPendingDelete}
      />

      <AlertDialog open={pendingDelete !== null} onOpenChange={(open) => !open && setPendingDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this application?</AlertDialogTitle>
            <AlertDialogDescription>
              {pendingDelete
                ? `${pendingDelete.role} at ${pendingDelete.company} will be removed from your tracker.`
                : "This application will be removed."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <Button type="button" variant="outline" onClick={() => setPendingDelete(null)}>
              Cancel
            </Button>
            <Button type="button" variant="destructive" disabled={deleting} onClick={confirmDelete}>
              {deleting ? "Deleting…" : "Delete"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function Empty({ onCreate, filtered }: { onCreate: () => void; filtered?: boolean }) {
  return (
    <div className="rounded-xl bg-card px-6 py-16 text-center ring-1 ring-foreground/10">
      <p className="font-heading text-2xl tracking-tight">
        {filtered ? "No roles in this view" : "Your board is empty"}
      </p>
      <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
        Add a company and role, then drag it from Wishlist to Applied when you send the application.
      </p>
      <Button type="button" className="mt-5" onClick={onCreate}>
        Add an application
      </Button>
    </div>
  );
}

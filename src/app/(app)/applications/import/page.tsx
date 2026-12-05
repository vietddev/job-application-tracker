import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ImportWizard } from "@/components/applications/import-wizard";
import { listApplicationIdentities } from "@/lib/applications";
import { getCurrentUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Import" };

export default async function ImportPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/api/auth/clear");
  const existing = await listApplicationIdentities(user.id);

  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm text-muted-foreground">
          <Link href="/applications" className="hover:text-foreground hover:underline">
            Applications
          </Link>
        </p>
        <h1 className="font-heading text-3xl tracking-tight">Import CSV</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Bring in applications from a spreadsheet. You&apos;ll map the columns and review every
          row before anything is saved.
        </p>
      </div>
      <ImportWizard existing={existing} />
    </div>
  );
}

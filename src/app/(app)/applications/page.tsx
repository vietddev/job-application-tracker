import type { Metadata } from "next";
import { ApplicationFilters } from "@/components/applications/filters";
import { ApplicationsClient } from "@/components/applications/applications-client";
import { listApplications } from "@/lib/applications";
import { getCurrentUser } from "@/lib/auth";
import { exportApplicationsHref, hasActiveFilters, parseFilters, parseView } from "@/lib/filters";
import { EMPTY_FILTERS } from "@/lib/types";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "Applications" };

export default async function ApplicationsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/api/auth/clear");

  const params = await searchParams;
  const filters = parseFilters(params);
  const view = parseView(params);
  const applications = await listApplications(user.id, filters);

  return (
    <div className="space-y-4">
      <ApplicationFilters filters={filters} view={view} />
      <ApplicationsClient
        applications={applications}
        view={view}
        filtered={hasActiveFilters(filters)}
        exportHref={exportApplicationsHref(filters)}
        exportAllHref={exportApplicationsHref(EMPTY_FILTERS)}
      />
    </div>
  );
}

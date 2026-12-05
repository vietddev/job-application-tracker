import { listApplications } from "@/lib/applications";
import { exportFilename, serializeApplicationsCsv } from "@/lib/csv/serialize";
import { parseFilters } from "@/lib/filters";
import { requireApiUser } from "@/lib/http";

export async function GET(request: Request) {
  const auth = await requireApiUser();
  if (!auth.user) return auth.response;

  const url = new URL(request.url);
  const filters = parseFilters(Object.fromEntries(url.searchParams.entries()));
  const applications = await listApplications(auth.user.id, filters);
  const filename = exportFilename(new Date());

  return new Response(serializeApplicationsCsv(applications), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

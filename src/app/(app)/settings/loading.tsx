import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";

const FIELDS = ["name", "email", "preference"] as const;

export default function SettingsLoading() {
  return (
    <LoadingRegion label="Loading settings" className="mx-auto max-w-2xl space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-9 w-36" />
        <Skeleton className="h-4 w-full max-w-md" />
      </div>
      <div className="space-y-4 rounded-xl bg-card p-4 ring-1 ring-foreground/10">
        {FIELDS.map((field) => (
          <div key={field} className="space-y-1.5">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-8 w-full rounded-lg" />
          </div>
        ))}
        <Skeleton className="h-8 w-28 rounded-lg" />
      </div>
    </LoadingRegion>
  );
}

import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";

export default function ApplicationDetailLoading() {
  return (
    <LoadingRegion label="Loading application" className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-9 w-72 max-w-full" />
        <Skeleton className="h-4 w-48" />
      </div>
      <div className="grid gap-3 lg:grid-cols-3">
        <div className="space-y-3 rounded-xl bg-card p-4 ring-1 ring-foreground/10 lg:col-span-2">
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-24 w-full rounded-lg" />
        </div>
        <div className="h-fit space-y-3 rounded-xl bg-card p-4 ring-1 ring-foreground/10">
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-8 w-full rounded-lg" />
        </div>
      </div>
    </LoadingRegion>
  );
}
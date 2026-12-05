import Link from "next/link";
import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";

export default function ImportLoading() {
  return (
    <LoadingRegion label="Loading import" className="space-y-4">
      <div>
        <p className="text-sm text-muted-foreground">
          <Link href="/applications" className="hover:text-foreground hover:underline">
            Applications
          </Link>
        </p>
        <h1 className="font-heading text-3xl tracking-tight">Import CSV</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Bring in applications from a spreadsheet. You&apos;ll map the columns and review every row
          before anything is saved.
        </p>
      </div>
      <div className="space-y-5">
        <div className="flex flex-wrap gap-2">
          <Skeleton className="h-7 w-24 rounded-full" />
          <Skeleton className="h-7 w-36 rounded-full" />
          <Skeleton className="h-7 w-24 rounded-full" />
        </div>
        <div className="flex flex-col items-center rounded-xl border border-dashed border-border bg-card px-6 py-14 text-center">
          <Skeleton className="size-10 rounded-lg" />
          <Skeleton className="mt-4 h-8 w-52" />
          <Skeleton className="mt-2 h-4 w-full max-w-md" />
          <Skeleton className="mt-1 h-4 w-4/5 max-w-sm" />
          <Skeleton className="mt-5 h-8 w-32 rounded-lg" />
        </div>
      </div>
    </LoadingRegion>
  );
}

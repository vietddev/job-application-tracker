import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";

const VERSIONS = ["one", "two", "three"] as const;

export default function CvLoading() {
  return (
    <LoadingRegion label="Loading CVs" className="space-y-5">
      <div>
        <h1 className="font-heading text-3xl tracking-tight">CV</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Upload a PDF or DOCX you already have. Harbor reads the text, checks it, and keeps that
          text. The original file is not stored.
        </p>
      </div>

      <div className="rounded-xl bg-card p-4 ring-1 ring-foreground/10">
        <div className="text-sm font-medium">Upload a CV</div>
        <p className="mt-1 text-xs text-muted-foreground">
          PDF or DOCX, up to 4 MB. A check runs as soon as it uploads.
        </p>
        <Skeleton className="mt-3 h-8 w-64 max-w-full rounded-lg" />
      </div>

      <section className="rounded-xl bg-card p-4 ring-1 ring-foreground/10">
        <h2 className="font-heading text-xl tracking-tight">Score against a job description</h2>
        <Skeleton className="mt-2 h-4 w-full max-w-xl" />
        <Skeleton className="mt-4 h-24 w-full rounded-lg" />
        <h3 className="mt-4 border-t border-border pt-4 font-heading text-lg tracking-tight">Saved job checks</h3>
        <Skeleton className="mt-3 h-12 w-full rounded-lg" />
      </section>

      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {VERSIONS.map((version) => (
          <li key={version} className="flex flex-col rounded-xl bg-card p-4 ring-1 ring-foreground/10">
            <div className="flex items-start justify-between gap-3">
              <Skeleton className="h-7 w-32" />
              <Skeleton className="h-6 w-10 rounded-full" />
            </div>
            <Skeleton className="mt-2 h-4 w-40" />
            <Skeleton className="mt-2 h-4 w-28" />
            <div className="mt-4 flex flex-wrap gap-1">
              <Skeleton className="h-8 w-14 rounded-lg" />
              <Skeleton className="h-8 w-16 rounded-lg" />
              <Skeleton className="h-8 w-14 rounded-lg" />
            </div>
          </li>
        ))}
      </ul>
    </LoadingRegion>
  );
}

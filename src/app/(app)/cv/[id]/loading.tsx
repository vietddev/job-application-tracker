import Link from "next/link";
import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";
import { buttonVariants } from "@/components/ui/button";

const BREAKDOWN = ["readability", "bullets", "completeness", "length"] as const;

export default function CvDetailLoading() {
  return (
    <LoadingRegion label="Loading this CV" className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/cv" className="text-sm text-muted-foreground hover:text-foreground">
            All CVs
          </Link>
          <Skeleton className="mt-1 h-9 w-64 max-w-full" />
          <Skeleton className="mt-2 h-4 w-80 max-w-full" />
          <p className="mt-1 text-sm text-muted-foreground">
            The original file is not stored. This is the text Harbor read.
          </p>
          <div className="mt-3 inline-flex rounded-lg bg-muted p-0.5">
            <Skeleton className="h-7 w-14 rounded-md" />
            <Skeleton className="h-7 w-16 rounded-md" />
          </div>
        </div>
        <div className="flex gap-2">
          <span className={buttonVariants({ variant: "outline" })}>Rename</span>
          <span className={buttonVariants({ variant: "destructive" })}>Delete</span>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(18rem,0.8fr)]">
        <div className="space-y-4">
          <section className="rounded-xl bg-card p-4 ring-1 ring-foreground/10">
            <h2 className="font-heading text-xl tracking-tight">ATS problems</h2>
            <div className="mt-3 space-y-2">
              <Skeleton className="h-14 w-full rounded-lg" />
              <Skeleton className="h-14 w-full rounded-lg" />
            </div>
          </section>
          <section className="rounded-xl bg-card p-4 ring-1 ring-foreground/10">
            <h2 className="font-heading text-xl tracking-tight">What Harbor read</h2>
            <Skeleton className="mt-2 h-4 w-full max-w-lg" />
            <Skeleton className="mt-3 h-80 w-full rounded-lg" />
          </section>
        </div>
        <section className="h-fit rounded-xl bg-card p-4 ring-1 ring-foreground/10">
          <h2 className="font-heading text-xl tracking-tight">Overall CV check</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            An estimate of how readable this CV is. It is not an official ATS score.
          </p>
          <Skeleton className="mt-3 h-12 w-20 rounded-xl" />
          <div className="mt-4 space-y-3">
            {BREAKDOWN.map((row) => (
              <div key={row}>
                <Skeleton className="h-4 w-36" />
                <Skeleton className="mt-1.5 h-2 w-full rounded-full" />
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="rounded-xl bg-card p-4 ring-1 ring-foreground/10">
        <h2 className="font-heading text-xl tracking-tight">Score against a job description</h2>
        <Skeleton className="mt-2 h-4 w-full max-w-xl" />
        <Skeleton className="mt-4 h-24 w-full rounded-lg" />
        <Skeleton className="mt-3 h-8 w-24 rounded-lg" />
        <h3 className="mt-4 border-t border-border pt-4 font-heading text-lg tracking-tight">Saved job checks</h3>
        <Skeleton className="mt-3 h-12 w-full rounded-lg" />
      </section>
    </LoadingRegion>
  );
}

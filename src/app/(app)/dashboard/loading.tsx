import Link from "next/link";
import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { STAGE_META } from "@/lib/stages";
import { STAGES } from "@/lib/types";
import { cn } from "cn";

const STATS = [
  { label: "Total applications", detail: "Including wishlist" },
  { label: "In progress", detail: "Applied or interviewing" },
  { label: "Response rate", detail: "Submitted roles that left Applied" },
  { label: "Offer rate", detail: "Offers among submitted roles" },
] as const;

const MONTH_BARS = ["h-[42%]", "h-[68%]", "h-[36%]", "h-[84%]", "h-[55%]", "h-[73%]"] as const;

export default function DashboardLoading() {
  return (
    <LoadingRegion label="Loading dashboard" className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Skeleton className="h-5 w-28" />
          <Skeleton className="h-9 w-56" />
        </div>
        <Link href="/applications" className={cn(buttonVariants())}>
          Open applications
        </Link>
      </div>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {STATS.map((stat) => (
          <Card key={stat.label}>
            <CardHeader>
              <CardDescription>{stat.label}</CardDescription>
              <Skeleton className="h-9 w-16" />
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground">{stat.detail}</p>
            </CardContent>
          </Card>
        ))}
      </section>

      <section className="grid gap-3 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Applications over time</CardTitle>
            <CardDescription>Counted by the date you applied, last six months.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex h-64 items-end gap-3">
              {MONTH_BARS.map((height) => (
                <Skeleton key={height} className={cn("min-w-0 flex-1 rounded-t-md", height)} />
              ))}
            </div>
          </CardContent>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>By stage</CardTitle>
            <CardDescription>
              Rates ignore wishlist items. They use the current stage, not a history of moves.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-3">
              {STAGES.map((stage) => (
                <li key={stage}>
                  <div className="mb-1 flex items-center justify-between text-sm">
                    <span className="font-medium">{STAGE_META[stage].label}</span>
                    <Skeleton className="h-4 w-4" />
                  </div>
                  <Skeleton className="h-2 w-full rounded-full" />
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </section>

      <Card>
        <CardHeader>
          <CardTitle>Recent applications</CardTitle>
          <CardDescription>Latest by the date you applied.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-2">
          {["one", "two", "three", "four"].map((row) => (
            <div key={row} className="flex items-center justify-between gap-3 rounded-lg px-2 py-2">
              <div>
                <Skeleton className="h-5 w-56 max-w-full" />
                <Skeleton className="mt-1 h-3 w-24" />
              </div>
              <Skeleton className="h-5 w-20 rounded-full" />
            </div>
          ))}
        </CardContent>
      </Card>
    </LoadingRegion>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { StageBars, TimelineChart } from "@/components/dashboard/charts";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getCurrentUser } from "@/lib/auth";
import { formatDate, formatPercent } from "@/lib/format";
import { STAGE_META } from "@/lib/stages";
import { getDashboardStats } from "@/lib/stats";
import { cn } from "cn";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/api/auth/clear");
  const stats = await getDashboardStats(user.id);
  const firstName = user.name.split(" ")[0] || user.name;
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: "Europe/Helsinki" }).format(new Date()));
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">{greeting}</p>
          <h1 className="font-heading text-3xl tracking-tight">{firstName}&apos;s search</h1>
        </div>
        <Link href="/applications" className={cn(buttonVariants())}>
          Open applications
        </Link>
      </div>

      {stats.total === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>No applications yet</CardTitle>
            <CardDescription>
              Add the roles you&apos;re considering. Stats appear once the first one is saved.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link href="/applications" className={cn(buttonVariants())}>
              Add your first application
            </Link>
          </CardContent>
        </Card>
      ) : (
        <>
          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Stat label="Total applications" value={String(stats.total)} detail="Including wishlist" />
            <Stat
              label="In progress"
              value={String(stats.inProgress)}
              detail="Applied or interviewing"
            />
            <Stat
              label="Response rate"
              value={formatPercent(stats.responseRate)}
              detail="Submitted roles that left Applied"
            />
            <Stat
              label="Offer rate"
              value={formatPercent(stats.offerRate)}
              detail="Offers among submitted roles"
            />
          </section>

          <section className="grid gap-3 lg:grid-cols-5">
            <Card className="lg:col-span-3">
              <CardHeader>
                <CardTitle>Applications over time</CardTitle>
                <CardDescription>Counted by the date you applied, last six months.</CardDescription>
              </CardHeader>
              <CardContent>
                <TimelineChart data={stats.monthly} />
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
                <StageBars counts={stats.counts} />
              </CardContent>
            </Card>
          </section>

          <Card>
            <CardHeader>
              <CardTitle>Recent applications</CardTitle>
              <CardDescription>Latest by the date you applied.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-2">
              {stats.recent.map((application) => (
                <Link
                  key={application.id}
                  href={`/applications?q=${encodeURIComponent(application.company)}`}
                  className="flex items-center justify-between gap-3 rounded-lg px-2 py-2 hover:bg-muted"
                >
                  <div>
                    <p className="text-sm font-medium">
                      {application.role}{" "}
                      <span className="font-normal text-muted-foreground">at {application.company}</span>
                    </p>
                    <p className="text-xs text-muted-foreground">{formatDate(application.dateApplied)}</p>
                  </div>
                  <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", STAGE_META[application.stage].badge)}>
                    {STAGE_META[application.stage].label}
                  </span>
                </Link>
              ))}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

function Stat({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <Card>
      <CardHeader>
        <CardDescription>{label}</CardDescription>
        <CardTitle className="font-heading text-3xl tracking-tight">{value}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-xs text-muted-foreground">{detail}</p>
      </CardContent>
    </Card>
  );
}

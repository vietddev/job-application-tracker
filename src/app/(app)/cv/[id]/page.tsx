import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { CvDetail } from "@/components/cv/cv-detail";
import { getCurrentUser } from "@/lib/auth";
import { getCv } from "@/lib/cv/files";
import { listJobChecks } from "@/lib/cv/job-checks";

export const metadata: Metadata = { title: "CV check" };

export default async function CvDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/api/auth/clear");

  const { id } = await params;
  const [cv, checks] = await Promise.all([getCv(user.id, id), listJobChecks(user.id, id)]);
  if (!cv) notFound();

  return <CvDetail cv={cv} checks={checks} />;
}

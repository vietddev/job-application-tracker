import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CvManager } from "@/components/cv/cv-manager";
import { getCurrentUser } from "@/lib/auth";
import { listCvSummaries } from "@/lib/cv/files";

export const metadata: Metadata = { title: "CV" };

export default async function CvPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/api/auth/clear");
  const cvs = await listCvSummaries(user.id);

  return <CvManager cvs={cvs} />;
}

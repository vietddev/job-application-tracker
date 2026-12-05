import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ResumesManager } from "@/components/resumes/resumes-manager";
import { getCurrentUser } from "@/lib/auth";
import { listResumes } from "@/lib/resumes";

export const metadata: Metadata = { title: "Resumes" };

export default async function ResumesPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/api/auth/clear");
  const resumes = await listResumes(user.id);

  return <ResumesManager resumes={resumes} />;
}

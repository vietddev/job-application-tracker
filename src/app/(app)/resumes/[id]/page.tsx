import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ResumeEditor } from "@/components/resumes/resume-editor";
import { getApplication } from "@/lib/applications";
import { getCurrentUser } from "@/lib/auth";
import { getResume } from "@/lib/resumes";

export const metadata: Metadata = { title: "Edit resume" };

export default async function ResumeEditorPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/api/auth/clear");

  const { id } = await params;
  const query = await searchParams;
  const resume = await getResume(user.id, id);
  if (!resume) notFound();

  const requested = typeof query.application === "string" ? query.application : null;
  const application = requested ? await getApplication(user.id, requested) : null;

  return (
    <ResumeEditor
      resume={resume}
      applicationId={application?.id ?? null}
      jobLabel={application ? `${application.role} at ${application.company}` : null}
    />
  );
}

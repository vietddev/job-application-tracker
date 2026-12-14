import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

/**
 * Checks ownership before the page's loading skeleton starts streaming,
 * so an unknown or someone else's CV id gets a real 404 instead of a 200 not-found page.
 */
export default async function CvDetailLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/api/auth/clear");
  const { id } = await params;
  const owned = await prisma.cvFile.findFirst({ where: { id, userId: user.id }, select: { id: true } });
  if (!owned) notFound();
  return children;
}

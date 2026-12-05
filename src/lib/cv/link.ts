import { CvAccessError, authorizeCvLink } from "@/lib/cv/access";
import { prisma } from "@/lib/prisma";

export async function resolveCvLink(userId: string, cvFileId: string | null) {
  if (cvFileId == null || cvFileId === "") return null;
  const cv = await prisma.cvFile.findFirst({
    where: { id: cvFileId, userId },
    select: { id: true, userId: true },
  });
  const decision = authorizeCvLink(userId, cvFileId, cv);
  if (!decision.ok) throw new CvAccessError();
  return decision.cvFileId;
}

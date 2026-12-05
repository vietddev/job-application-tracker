export class ResumeAccessError extends Error {
  constructor() {
    super("Resume not found");
    this.name = "ResumeAccessError";
  }
}

export function readOwnedResume<T extends { userId: string }>(
  userId: string,
  resume: T | null | undefined,
): T | null {
  if (!resume || resume.userId !== userId) return null;
  return resume;
}

/** PDF export uses the same ownership rule as a read. */
export function authorizeResumeExport<T extends { userId: string }>(
  userId: string,
  resume: T | null | undefined,
): T | null {
  return readOwnedResume(userId, resume);
}

export function authorizeResumeLink(
  userId: string,
  resumeId: string | null,
  resume: { id: string; userId: string } | null,
): { ok: true; resumeId: string | null } | { ok: false; reason: "not_found" } {
  if (resumeId == null || resumeId === "") return { ok: true, resumeId: null };
  if (!resume || resume.userId !== userId || resume.id !== resumeId) {
    return { ok: false, reason: "not_found" };
  }
  return { ok: true, resumeId: resume.id };
}

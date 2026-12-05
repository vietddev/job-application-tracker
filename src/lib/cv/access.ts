export class CvAccessError extends Error {
  constructor() {
    super("CV not found");
    this.name = "CvAccessError";
  }
}

export function readOwnedJobCheck<T extends { userId: string }>(userId: string, row: T | null | undefined): T | null {
  if (!row || row.userId !== userId) return null;
  return row;
}

export function readOwnedCv<T extends { userId: string }>(userId: string, cv: T | null | undefined): T | null {
  if (!cv || cv.userId !== userId) return null;
  return cv;
}

export function authorizeCvLink(
  userId: string,
  cvFileId: string | null,
  cv: { id: string; userId: string } | null,
): { ok: true; cvFileId: string | null } | { ok: false; reason: "not_found" } {
  if (cvFileId == null || cvFileId === "") return { ok: true, cvFileId: null };
  if (!cv || cv.userId !== userId || cv.id !== cvFileId) {
    return { ok: false, reason: "not_found" };
  }
  return { ok: true, cvFileId: cv.id };
}

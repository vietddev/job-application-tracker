/** Stay under Vercel's 4.5 MB function payload limit, including multipart overhead. */
export const MAX_CV_BYTES = 4 * 1024 * 1024;

export const CV_TOO_LARGE_MESSAGE = "That file is larger than 4 MB.";

export function cvFileTooLarge(size: number) {
  return size > MAX_CV_BYTES;
}

export function cvUploadErrorMessage(
  status: number,
  data: { error?: string } | null,
  fallback: string,
) {
  if (status === 413) return data?.error?.trim() || CV_TOO_LARGE_MESSAGE;
  return data?.error?.trim() || fallback;
}

/** Read an upload response that may be JSON or a plain-text 413 from the platform. */
export async function readUploadJson<T extends { error?: string }>(response: Response): Promise<T | null> {
  const text = await response.text();
  if (!text.trim()) return null;
  try {
    const data = JSON.parse(text) as T;
    if (!data || typeof data !== "object") return null;
    return data;
  } catch {
    return null;
  }
}

export type ExistingApplication = {
  id: string;
  company: string;
  role: string;
};

export type DuplicateFlag = {
  kind: "existing" | "file";
  existingId: string | null;
  /** First row in this file with the same company and role. */
  canonicalIndex: number;
};

export function applicationKey(company: string, role: string) {
  return `${company.trim().toLowerCase()}\0${role.trim().toLowerCase()}`;
}

/**
 * Flag a row when company + role (trimmed, case-insensitive) matches one of
 * the user's saved applications or another row in the file.
 * A saved application wins over a file-only match. When several saved
 * applications match, the first one in `existing` is used — pass the most
 * recently updated first.
 * Rows missing a company or role are not treated as duplicates.
 */
export function findDuplicateFlags(
  rows: { company: string; role: string }[],
  existing: ExistingApplication[],
): Array<DuplicateFlag | null> {
  const existingByKey = new Map<string, string>();
  for (const application of existing) {
    if (!application.company.trim() || !application.role.trim()) continue;
    const key = applicationKey(application.company, application.role);
    if (!existingByKey.has(key)) existingByKey.set(key, application.id);
  }

  const counts = new Map<string, number>();
  const firstIndex = new Map<string, number>();
  rows.forEach((row, index) => {
    if (!row.company.trim() || !row.role.trim()) return;
    const key = applicationKey(row.company, row.role);
    counts.set(key, (counts.get(key) ?? 0) + 1);
    if (!firstIndex.has(key)) firstIndex.set(key, index);
  });

  return rows.map((row) => {
    if (!row.company.trim() || !row.role.trim()) return null;
    const key = applicationKey(row.company, row.role);
    const existingId = existingByKey.get(key);
    const canonicalIndex = firstIndex.get(key) ?? 0;
    if (existingId) {
      return { kind: "existing", existingId, canonicalIndex };
    }
    if ((counts.get(key) ?? 0) > 1) {
      return { kind: "file", existingId: null, canonicalIndex };
    }
    return null;
  });
}

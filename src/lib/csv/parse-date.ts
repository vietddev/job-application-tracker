const MONTHS: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

function toIso(year: number, month: number, day: number) {
  if (year < 1900 || year > 2200) return null;
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/**
 * Parse a date cell into `yyyy-mm-dd`.
 * Accepts ISO dates (with an optional time), Finnish `d.m.yyyy` / `dd.mm.yyyy`,
 * day-first `d/m/yyyy`, and month-name formats. Returns null when empty or
 * unparseable — callers use `interpretDate` to tell those apart.
 * Numeric dates are day-first, so `5/3/2024` is 5 March 2024.
 */
export function parseFlexibleDate(value: string) {
  const text = value.trim().replace(/^\uFEFF/, "");
  if (!text) return null;

  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s]\d{1,2}:\d{2}(?::\d{2})?(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?)?$/.exec(
    text,
  );
  if (iso) return toIso(Number(iso[1]), Number(iso[2]), Number(iso[3]));

  const ymd = /^(\d{4})\s*[./]\s*(\d{1,2})\s*[./]\s*(\d{1,2})$/.exec(text);
  if (ymd) return toIso(Number(ymd[1]), Number(ymd[2]), Number(ymd[3]));

  const dmy = /^(\d{1,2})\s*[./-]\s*(\d{1,2})\s*[./-]\s*(\d{4})$/.exec(text);
  if (dmy) return toIso(Number(dmy[3]), Number(dmy[2]), Number(dmy[1]));

  const monthFirst = /^([A-Za-z]+)\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})$/.exec(text);
  if (monthFirst) {
    const month = MONTHS[monthFirst[1].toLowerCase()];
    if (!month) return null;
    return toIso(Number(monthFirst[3]), month, Number(monthFirst[2]));
  }

  const dayFirst = /^(\d{1,2})(?:st|nd|rd|th)?(?:\s+of)?\s+([A-Za-z]+),?\s+(\d{4})$/.exec(text);
  if (dayFirst) {
    const month = MONTHS[dayFirst[2].toLowerCase()];
    if (!month) return null;
    return toIso(Number(dayFirst[3]), month, Number(dayFirst[1]));
  }

  return null;
}

export function interpretDate(value: string): { iso: string | null; unparseable: boolean } {
  const trimmed = value.trim();
  if (!trimmed) return { iso: null, unparseable: false };
  const iso = parseFlexibleDate(trimmed);
  if (!iso) return { iso: null, unparseable: true };
  return { iso, unparseable: false };
}

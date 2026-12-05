import Papa from "papaparse";

export const MAX_IMPORT_ROWS = 500;
const MAX_CHARS = 2_000_000;

export type ParsedCsv = {
  headers: string[];
  rows: string[][];
  delimiter: string;
};

function uniqueHeaders(headers: string[]) {
  const seen = new Map<string, number>();
  return headers.map((header) => {
    const count = seen.get(header) ?? 0;
    seen.set(header, count + 1);
    return count === 0 ? header : `${header} (${count + 1})`;
  });
}

/** Parse a whole CSV document, including quoted commas, BOM, `;`, and CRLF. */
export function parseCsv(text: string): { ok: true; csv: ParsedCsv } | { ok: false; error: string } {
  const source = text.replace(/^\uFEFF/, "");
  if (!source.trim()) return { ok: false, error: "That file is empty." };
  if (source.length > MAX_CHARS) {
    return { ok: false, error: `That file is too large. Import up to ${MAX_IMPORT_ROWS} rows.` };
  }
  if (source.startsWith("PK")) {
    return { ok: false, error: "That looks like a spreadsheet. Save it as CSV and try again." };
  }

  const result = Papa.parse<string[]>(source, {
    header: false,
    skipEmptyLines: "greedy",
  });

  const brokenQuotes = result.errors.some((error) => error.type === "Quotes");
  if (brokenQuotes) {
    return { ok: false, error: "That CSV couldn't be read. Check the quotes and try again." };
  }

  const matrix = result.data.filter((row) => row.some((cell) => String(cell).trim() !== ""));
  if (matrix.length < 2) {
    return { ok: false, error: "The file needs a header row and at least one application." };
  }

  const headers = uniqueHeaders(
    matrix[0].map((cell, index) => {
      const name = String(cell).replace(/^\uFEFF/, "").trim();
      return name || `Column ${index + 1}`;
    }),
  );
  const rows = matrix.slice(1).map((row) => {
    const cells = row.map((cell) => String(cell).trim());
    while (cells.length < headers.length) cells.push("");
    return cells.slice(0, headers.length);
  });

  if (rows.length > MAX_IMPORT_ROWS) {
    return { ok: false, error: `Import up to ${MAX_IMPORT_ROWS} rows at a time.` };
  }
  if (rows.length === 0) {
    return { ok: false, error: "The file needs a header row and at least one application." };
  }

  return {
    ok: true,
    csv: {
      headers,
      rows,
      delimiter: result.meta.delimiter,
    },
  };
}

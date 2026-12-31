export interface TextMetrics {
  characters: number;
  graphemes: number;
  words: number;
  lines: number;
  utf8Bytes: number;
}

/**
 * Counts characters, grapheme clusters (Unicode-safe), words, lines, and UTF-8 bytes.
 */
export function computeTextMetrics(text: string): TextMetrics {
  const encoder = new TextEncoder();
  const utf8Bytes = encoder.encode(text).length;

  let graphemes = text.length;
  if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
    const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });
    graphemes = Array.from(segmenter.segment(text)).length;
  }

  const trimmed = text.trim();
  const words = trimmed ? trimmed.split(/\s+/).length : 0;
  const lines = text.length === 0 ? 0 : text.split(/\r?\n/).length;

  return {
    characters: text.length,
    graphemes,
    words,
    lines,
    utf8Bytes,
  };
}

function escapeCsvCell(value: unknown): string {
  const str =
    value === null || value === undefined
      ? ""
      : typeof value === "object"
        ? JSON.stringify(value)
        : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function escapeMarkdownCell(value: unknown): string {
  const str =
    value === null || value === undefined
      ? ""
      : typeof value === "object"
        ? JSON.stringify(value)
        : String(value);
  return str.replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
}

function normalizeJsonRecords(parsed: unknown): Record<string, unknown>[] {
  if (Array.isArray(parsed)) {
    if (parsed.length === 0) return [];
    if (parsed.every((item) => item && typeof item === "object" && !Array.isArray(item))) {
      return parsed as Record<string, unknown>[];
    }
    return parsed.map((value) => ({ value }));
  }

  if (parsed && typeof parsed === "object") {
    return [parsed as Record<string, unknown>];
  }

  return [{ value: parsed }];
}

function collectHeaders(records: Record<string, unknown>[]): string[] {
  const headerSet = new Set<string>();
  for (const record of records) {
    for (const key of Object.keys(record)) {
      headerSet.add(key);
    }
  }
  return Array.from(headerSet);
}

export function formatAndValidateJson(raw: string): string {
  const parsed: unknown = JSON.parse(raw);
  return JSON.stringify(parsed, null, 2);
}

export function jsonToCsv(raw: string): string {
  const parsed: unknown = JSON.parse(raw);
  const records = normalizeJsonRecords(parsed);
  if (records.length === 0) return "";

  const headers = collectHeaders(records);
  const lines = [headers.map(escapeCsvCell).join(",")];
  for (const record of records) {
    lines.push(headers.map((h) => escapeCsvCell(record[h])).join(","));
  }
  return lines.join("\n");
}

export function jsonToMarkdownTable(raw: string): string {
  const parsed: unknown = JSON.parse(raw);
  const records = normalizeJsonRecords(parsed);
  if (records.length === 0) return "";

  const headers = collectHeaders(records);
  const headerRow = `| ${headers.map(escapeMarkdownCell).join(" | ")} |`;
  const dividerRow = `| ${headers.map(() => "---").join(" | ")} |`;
  const dataRows = records.map(
    (record) => `| ${headers.map((h) => escapeMarkdownCell(record[h])).join(" | ")} |`
  );

  return [headerRow, dividerRow, ...dataRows].join("\n");
}

/**
 * Parses RFC 4180-style CSV text (supporting quoted fields, commas, and newlines)
 * into an array of JSON objects keyed by the header row.
 */
export function csvToJson(raw: string): string {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = "";
  let inQuotes = false;

  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    const next = raw[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentField += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentField += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      currentRow.push(currentField);
      currentField = "";
    } else if (ch === "\n") {
      currentRow.push(currentField);
      if (currentRow.some((cell) => cell.length > 0)) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentField = "";
    } else if (ch === "\r") {
      continue;
    } else {
      currentField += ch;
    }
  }

  currentRow.push(currentField);
  if (currentRow.some((cell) => cell.length > 0)) {
    rows.push(currentRow);
  }

  if (rows.length < 2) {
    throw new Error("CSV needs a header row and at least one data row.");
  }

  const headers = rows[0].map((h, idx) => h.trim() || `col_${idx + 1}`);
  const objects = rows.slice(1).map((row) => {
    const obj: Record<string, string> = {};
    headers.forEach((header, idx) => {
      obj[header] = row[idx] ?? "";
    });
    return obj;
  });

  return JSON.stringify(objects, null, 2);
}

export function markdownTableToJson(raw: string): string {
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.startsWith("|") && line.endsWith("|"));

  if (lines.length < 2) {
    throw new Error("Provide a Markdown table with a header row and separator row.");
  }

  const splitRow = (line: string): string[] =>
    line
      .slice(1, -1)
      .split(/(?<!\\)\|/)
      .map((cell) => cell.trim().replace(/\\\|/g, "|"));

  const headers = splitRow(lines[0]);
  const dataLines = lines.slice(1).filter((line) => {
    const cells = splitRow(line);
    return !cells.every((c) => /^:?-{3,}:?$/.test(c));
  });

  const objects = dataLines.map((line) => {
    const cells = splitRow(line);
    const obj: Record<string, string> = {};
    headers.forEach((header, idx) => {
      obj[header] = cells[idx] ?? "";
    });
    return obj;
  });

  return JSON.stringify(objects, null, 2);
}

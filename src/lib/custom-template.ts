import ExcelJS from "exceljs";

function parseCsvLines(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  const clean = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"' && clean[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cell.trim());
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && clean[i + 1] === "\n") i++;
      row.push(cell.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }
  row.push(cell.trim());
  if (row.some((c) => c.length > 0)) rows.push(row);
  return rows;
}

const HEADER_NOISE = new Set([
  "s.no",
  "sno",
  "sr.no",
  "sr no",
  "#",
  "no",
  "field",
  "fields",
  "question",
  "questions",
  "parameter",
  "parameters",
  "bid synopsis",
  "requirement",
  "item",
  "label",
]);

function extractFieldsFromRows(rows: string[][]): string[] {
  const fields: string[] = [];
  const seen = new Set<string>();

  for (let rIdx = 0; rIdx < rows.length; rIdx++) {
    const cols = rows[rIdx].map((c) => c.trim()).filter(Boolean);
    if (cols.length === 0) continue;

    // Pick column B if column A is numeric S.No, otherwise column A
    let candidate = cols[0];
    if (cols.length >= 2 && /^\d+\.?$/.test(cols[0])) {
      candidate = cols[1];
    }

    if (rIdx === 0 && HEADER_NOISE.has(candidate.toLowerCase())) {
      continue;
    }
    if (HEADER_NOISE.has(candidate.toLowerCase()) || /^\d+\.?$/.test(candidate)) {
      continue;
    }

    if (candidate && !seen.has(candidate.toLowerCase())) {
      seen.add(candidate.toLowerCase());
      fields.push(candidate);
    }
  }

  return fields;
}

const MAX_TEMPLATE_BYTES = 5 * 1024 * 1024; // 5 MB

export async function parseCustomTemplateFile(file: File): Promise<string[]> {
  if (file.size > MAX_TEMPLATE_BYTES) {
    throw new Error("Custom template exceeds the 5 MB safety limit.");
  }
  const lower = file.name.toLowerCase();
  if (lower.endsWith(".csv")) {
    const text = await file.text();
    const rows = parseCsvLines(text);
    return extractFieldsFromRows(rows);
  }

  if (lower.endsWith(".xlsx")) {
    const buf = await file.arrayBuffer();
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buf);
    const sheet = workbook.worksheets[0];
    if (!sheet) return [];

    const rows: string[][] = [];
    sheet.eachRow((row) => {
      const vals: string[] = [];
      row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
        const text = cell.text?.trim() ?? "";
        vals[colNumber - 1] = text;
      });
      rows.push(vals);
    });
    return extractFieldsFromRows(rows);
  }

  throw new Error("Unsupported file format. Please upload an .xlsx or .csv file.");
}

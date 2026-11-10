import "server-only";

import ExcelJS from "exceljs";
import Papa from "papaparse";

import { IMPORT_LIMITS } from "@/lib/domain/import/fields";
import { detectFileType } from "@/lib/validation/file-signature";

export type ParsedSheet = { fileType: "csv" | "xlsx"; headers: string[]; rows: Record<string, string>[] };
export type ParseResult = { ok: true; sheet: ParsedSheet } | { ok: false; error: string };

const CSV_MIME = new Set(["", "text/csv", "text/plain", "application/csv", "application/vnd.ms-excel", "text/comma-separated-values"]);
const XLSX_MIME = new Set(["", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "application/octet-stream", "application/zip"]);

/**
 * Validate and parse an uploaded spreadsheet on the server. Checks extension,
 * MIME type, magic bytes and size; reads cell values as plain data only.
 */
export async function parseSpreadsheet(file: File): Promise<ParseResult> {
  const name = file.name.toLowerCase();
  const ext = name.endsWith(".csv") ? "csv" : name.endsWith(".xlsx") ? "xlsx" : null;
  if (!ext) {
    if (/\.(xls|xlsm|xlsb|ods|numbers)$/.test(name)) return { ok: false, error: "Save the file as .xlsx (Excel Workbook) or .csv. Older .xls and macro-enabled files aren't accepted." };
    return { ok: false, error: "Upload a .csv or .xlsx file." };
  }
  if (file.size === 0) return { ok: false, error: "The file is empty." };
  if (file.size > IMPORT_LIMITS.maxBytes) {
    return { ok: false, error: `The file is ${(file.size / 1024 / 1024).toFixed(1)} MB; the limit is ${IMPORT_LIMITS.maxBytes / 1024 / 1024} MB.` };
  }
  const mimeOk = ext === "csv" ? CSV_MIME.has(file.type) : XLSX_MIME.has(file.type);
  if (!mimeOk) return { ok: false, error: `The file type (${file.type}) doesn't match a ${ext.toUpperCase()} file.` };

  const bytes = new Uint8Array(await file.arrayBuffer());
  const detected = detectFileType(bytes);
  if (ext === "csv" && detected !== "text") {
    return { ok: false, error: detected === "zip" ? "This looks like an Excel file renamed to .csv. Upload it as .xlsx." : "The CSV isn't readable text. Save it as CSV (UTF-8) and try again." };
  }
  if (ext === "xlsx" && detected !== "zip") return { ok: false, error: "This isn't a valid .xlsx file. Open it in Excel and save it as an Excel Workbook." };

  try {
    const sheet = ext === "csv" ? parseCsv(bytes) : await parseXlsx(bytes);
    if (sheet.headers.length === 0) return { ok: false, error: "The first row must contain column headings." };
    if (sheet.rows.length === 0) return { ok: false, error: "The file has headings but no student rows." };
    if (sheet.rows.length > IMPORT_LIMITS.maxRows) {
      return { ok: false, error: `The file has ${sheet.rows.length} rows; the limit is ${IMPORT_LIMITS.maxRows}. Split it into smaller files.` };
    }
    return { ok: true, sheet };
  } catch (error) {
    return { ok: false, error: `The file couldn't be read: ${error instanceof Error ? error.message : "unknown format"}. Re-save it and try again.` };
  }
}

function uniqueHeaders(raw: unknown[]): string[] {
  const seen = new Map<string, number>();
  return raw.map((h, i) => {
    let name = String(h ?? "").replace(/\s+/g, " ").trim() || `Column ${i + 1}`;
    const n = seen.get(name.toLowerCase()) ?? 0;
    seen.set(name.toLowerCase(), n + 1);
    if (n > 0) name = `${name} (${n + 1})`;
    return name;
  });
}

function parseCsv(bytes: Uint8Array): ParsedSheet {
  const text = new TextDecoder("utf-8").decode(bytes).replace(/^﻿/, "");
  const result = Papa.parse<string[]>(text, { skipEmptyLines: "greedy" });
  const fatal = result.errors.find((e) => e.type === "Quotes" || e.type === "Delimiter");
  if (fatal) throw new Error(`${fatal.message} (row ${(fatal.row ?? 0) + 1})`);
  const [head, ...body] = result.data;
  if (!head) return { fileType: "csv", headers: [], rows: [] };
  const headers = uniqueHeaders(head);
  const rows = body.map((cells) => Object.fromEntries(headers.map((h, i) => [h, (cells[i] ?? "").trim()])));
  return { fileType: "csv", headers, rows };
}

/** Plain value of an exceljs cell. Formulas are NOT evaluated: their cached result is used. */
function cellText(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === "number") return Number.isInteger(value) ? String(value) : String(value);
  if (typeof value === "string" || typeof value === "boolean") return String(value).trim();
  if (typeof value === "object") {
    if ("result" in value) return cellText((value as ExcelJS.CellFormulaValue).result as ExcelJS.CellValue);
    if ("formula" in value || "sharedFormula" in value) return "";
    if ("richText" in value) return (value as ExcelJS.CellRichTextValue).richText.map((r) => r.text).join("").trim();
    if ("text" in value) return String((value as ExcelJS.CellHyperlinkValue).text).trim();
    if ("error" in value) return "";
  }
  return "";
}

async function parseXlsx(bytes: Uint8Array): Promise<ParsedSheet> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer);
  const sheet = workbook.worksheets.find((ws) => ws.state === "visible") ?? workbook.worksheets[0];
  if (!sheet) return { fileType: "xlsx", headers: [], rows: [] };

  const raw: string[][] = [];
  sheet.eachRow({ includeEmpty: false }, (row) => {
    const values: string[] = [];
    for (let c = 1; c <= row.cellCount; c++) values.push(cellText(row.getCell(c).value));
    if (values.some((v) => v !== "")) raw.push(values);
  });
  const [head, ...body] = raw;
  if (!head) return { fileType: "xlsx", headers: [], rows: [] };
  const headers = uniqueHeaders(head);
  return { fileType: "xlsx", headers, rows: body.map((cells) => Object.fromEntries(headers.map((h, i) => [h, cells[i] ?? ""]))) };
}

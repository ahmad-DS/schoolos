"use server";

import { z } from "zod";

import { createAction } from "@/lib/actions/create-action";
import { dbErrorMessage } from "@/lib/actions/db-errors";
import { fail, ok } from "@/lib/actions/result";
import { track } from "@/lib/analytics/track";
import type { Session } from "@/lib/auth";
import { todayInTimeZone } from "@/lib/domain/dates";
import { IMPORT_FIELDS, IMPORT_LIMITS, type ImportRow } from "@/lib/domain/import/fields";
import { suggestMapping } from "@/lib/domain/import/mapping";
import { summarizeImport, validateImportRows, type RowError, type ValidationContext } from "@/lib/domain/import/validate";
import { rolesFor } from "@/lib/rbac/permissions";
import type { ServerSupabase } from "@/lib/supabase/server";
import type { Json } from "@/types/database";

import { parseSpreadsheet } from "./parse";

const ROLES = rolesFor("students:import");

const rowSchema = z
  .object(Object.fromEntries(IMPORT_FIELDS.map((f) => [f.key, z.string().max(300, `${f.label} is too long (max 300 characters).`).optional()])))
  .strict() as z.ZodType<ImportRow>;
const rowsSchema = z.array(rowSchema).min(1, "There are no rows to check.").max(IMPORT_LIMITS.maxRows, `Imports are limited to ${IMPORT_LIMITS.maxRows} rows.`);

/** Fresh validation context from the database (never from the client). */
async function buildContext(supabase: ServerSupabase, session: Session): Promise<ValidationContext> {
  const existing = new Set<string>();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from("students").select("admission_no").eq("school_id", session.schoolId).range(from, from + 999);
    if (error) throw new Error(`Couldn't read existing admission numbers: ${error.message}`);
    for (const s of data ?? []) existing.add(s.admission_no.trim().toUpperCase());
    if (!data || data.length < 1000) break;
  }
  const today = todayInTimeZone(session.school.timezone);
  // section_overview() covers the current academic year only, so "6A" is unambiguous.
  const { data: sections, error } = await supabase.rpc("section_overview", { p_date: today });
  if (error) throw new Error(`Couldn't read classes and sections: ${error.message}`);
  const map = new Map<string, Map<string, string>>();
  for (const s of sections ?? []) {
    const byName = map.get(s.class_name) ?? new Map<string, string>();
    byName.set(s.section_name.toUpperCase(), s.section_id);
    map.set(s.class_name, byName);
  }
  return { today, existingAdmissionNos: existing, sections: map };
}

/** Step 1: parse the uploaded file on the server and suggest a column mapping. */
export const parseImportFile = createAction({
  label: "read the file",
  roles: ROLES,
  schema: z.custom<FormData>((v) => v instanceof FormData, "The upload was not sent as a form."),
  handler: async (form, { supabase, session }) => {
    const file = form.get("file");
    if (!(file instanceof File)) return fail("Choose a CSV or Excel file to upload.");
    const parsed = await parseSpreadsheet(file);
    if (!parsed.ok) return fail(parsed.error);
    await track(supabase, session, "student_import", { stage: "parsed", rows: parsed.sheet.rows.length, file_type: parsed.sheet.fileType });
    return ok({
      fileName: file.name.slice(0, 200),
      fileType: parsed.sheet.fileType,
      headers: parsed.sheet.headers,
      rows: parsed.sheet.rows,
      mapping: suggestMapping(parsed.sheet.headers),
    });
  },
});

export type RowCheck = { rowNumber: number; errors: RowError[] };

/** Step 4: validate mapped rows against the rules and the school's current data. Writes nothing. */
export const validateImport = createAction({
  label: "check the rows",
  roles: ROLES,
  schema: z.object({ rows: rowsSchema, fileType: z.enum(["csv", "xlsx"]) }),
  handler: async ({ rows, fileType }, { supabase, session }) => {
    const results = validateImportRows(rows, await buildContext(supabase, session));
    const summary = summarizeImport(results);
    await track(supabase, session, "student_import", { stage: "validated", rows: rows.length, ready: summary.ready, errors: summary.withErrors, file_type: fileType });
    return ok({ summary, checks: results.filter((r) => r.errors.length > 0).map(({ rowNumber, errors }) => ({ rowNumber, errors })) });
  },
});

/**
 * Step 5: import. Re-validates everything server-side, writes only valid,
 * non-skipped rows in ONE transaction (public.import_students), and records
 * the run plus every rejected/skipped row.
 */
export const commitImport = createAction({
  label: "import students",
  roles: ROLES,
  schema: z.object({
    fileName: z.string().trim().min(1).max(200),
    fileType: z.enum(["csv", "xlsx"]),
    rows: rowsSchema,
    skipped: z.array(z.number().int().positive()).max(IMPORT_LIMITS.maxRows),
  }),
  handler: async ({ fileName, fileType, rows, skipped }, { supabase, session }) => {
    const skip = new Set(skipped);
    const results = validateImportRows(rows, await buildContext(supabase, session));
    const unresolved = results.filter((r) => r.errors.length > 0 && !skip.has(r.rowNumber));
    if (unresolved.length > 0) {
      return fail(`${unresolved.length} ${unresolved.length === 1 ? "row still has" : "rows still have"} errors (first: row ${unresolved[0]!.rowNumber}). Fix or skip them before importing.`);
    }
    const valid = results.filter((r) => r.student && !skip.has(r.rowNumber)).map((r) => r.student!);
    if (valid.length === 0) return fail("There are no valid rows to import.");

    type ErrorRow = { row_number: number; field: string | null; code: string; message: string; raw: Record<string, string> };
    const errors: ErrorRow[] = results
      .filter((r) => skip.has(r.rowNumber))
      .flatMap((r): ErrorRow[] =>
        r.errors.length > 0
          ? r.errors.map((e) => ({ row_number: r.rowNumber, field: e.field, code: e.code, message: e.message, raw: (rows[r.rowNumber - 1] ?? {}) as Record<string, string> }))
          : [{ row_number: r.rowNumber, field: null, code: "skipped", message: "Skipped by the admin", raw: (rows[r.rowNumber - 1] ?? {}) as Record<string, string> }],
      );

    const { data, error } = await supabase.rpc("import_students", {
      p_file_name: fileName,
      p_file_type: fileType,
      p_total_rows: rows.length,
      p_rows: valid as unknown as Json,
      p_errors: errors as unknown as Json,
    });
    if (error) return fail(dbErrorMessage(error, "import students"));
    const result = data as { import_id: string; imported: number; skipped: number };
    await track(supabase, session, "student_import", { stage: "imported", rows: rows.length, ready: result.imported, errors: errors.length, file_type: fileType });
    return ok(result);
  },
});

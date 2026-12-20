# ADR-0012: Student import: server parsing, two-pass validation, one transaction

- **Status:** Accepted
- **Date:** 2026-11-11

## Context
Schools arrive with spreadsheets of varying quality. Bad rows must never be imported silently, and a half-finished import is worse than none.

## Decision
1. **Parse on the server only** (`features/import/parse.ts`):
   - The extension must be `.csv` or `.xlsx`; `.xls` and `.xlsm` are rejected.
   - The MIME type must be consistent with the extension, and the magic bytes must match (UTF-8 text for CSV, a ZIP container for XLSX).
   - Limits are 5 MB and 5,000 rows.
   - CSV goes through papaparse. XLSX goes through exceljs reading plain values: formulas aren't evaluated and only cached results are used, and macros are never executed.
2. **Mapping** is suggested from header synonyms (`lib/domain/import/mapping.ts`). The admin can correct it.
3. **Validation is a pure domain function** (`validateImportRows`) that runs twice:
   - on **review**, with no writes, giving the summary, per-row errors, inline fixes and skips
   - again on **import**, with a fresh context of existing admission numbers and sections loaded from the database
   The import refuses if any unskipped row still has errors. A bad optional value (gender, blood group, roll number, contact details without a name) is an error too, never dropped.
4. **Write in one transaction.** `public.import_students` (SECURITY INVOKER, with its own admin check) inserts students, parents and links, the `student_imports` run, the `student_import_errors` for every skipped row, and the activity entry. If anything fails, nothing is written. A parent with the same name and phone (or name and email, without a phone) is reused, so siblings share one parent.
5. **Error report.** The client exports errors as a CSV, neutralising formula injection (`=`, `+`, `-`, `@`).

## Consequences
- The same code decides what is valid in both passes, and it's unit-tested. A committed 500-row sample is pinned to exactly 12/8/5/3 errors and 472 ready rows.
- Rows travel to the server twice, at up to about 3 MB for 5,000 rows, within the 8 MB server-action limit. Very large schools will need a background job with an upload-to-storage step.

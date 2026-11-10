import { readFileSync } from "node:fs";
import { join } from "node:path";

import Papa from "papaparse";
import { describe, expect, it } from "vitest";

import { applyMapping, mappingProblems, suggestMapping } from "../import/mapping";
import { summarizeImport, validateImportRows } from "../import/validate";

/** The committed 500-row sample must produce exactly the documented summary. */
describe("sample-student-import.csv", () => {
  const csv = readFileSync(join(__dirname, "../../../../supabase/seed/sample-student-import.csv"), "utf8");
  const parsed = Papa.parse<Record<string, string>>(csv, { header: true, skipEmptyLines: true });
  const headers = parsed.meta.fields ?? [];
  const year = parsed.data.find((r) => r["Admission No"]?.startsWith("IMP"))!["Admission No"]!.slice(3, 7);

  const sections = new Map(
    ["Nursery", "LKG", "UKG", ...Array.from({ length: 10 }, (_, i) => String(i + 1))].map((c) => [c, new Map([["A", `${c}-a`], ["B", `${c}-b`]])]),
  );
  const existing = new Set(Array.from({ length: 503 }, (_, i) => `SPS${year}-${String(i + 1).padStart(4, "0")}`));

  it("maps every important header automatically", () => {
    const mapping = suggestMapping(headers);
    expect(mappingProblems(mapping)).toEqual([]);
    expect(mapping).toMatchObject({ "Admission No": "admission_no", Name: "full_name", Class: "class", DOB: "date_of_birth", "Father Phone": "father_phone" });
  });

  it("yields 472 ready rows and the exact error counts", () => {
    const rows = applyMapping(parsed.data, suggestMapping(headers));
    const results = validateImportRows(rows, { today: `${Number(year) + 1}-01-15`, existingAdmissionNos: existing, sections });
    expect(parsed.data).toHaveLength(500);
    expect(summarizeImport(results)).toEqual({
      total: 500,
      ready: 472,
      withErrors: 28,
      byCode: { missing_admission_no: 12, duplicate_admission_no: 8, invalid_phone: 5, missing_class: 3 },
    });
  });
});

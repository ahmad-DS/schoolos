import { ERROR_CODES, type ImportErrorCode, type ImportField, type ImportRow } from "./fields";
import {
  isValidEmail,
  normalizeBloodGroup,
  normalizeClass,
  normalizeDob,
  normalizeGender,
  normalizeIndianMobile,
  normalizeRollNo,
  normalizeSection,
  splitName,
} from "./normalize";

export type RowError = { field: ImportField | null; code: ImportErrorCode; message: string };

export type ImportParent = {
  full_name: string;
  phone: string | null;
  email: string | null;
  relation: "father" | "mother" | "guardian";
  is_primary: boolean;
};

export type NormalizedStudent = {
  admission_no: string;
  first_name: string;
  last_name: string;
  gender: "male" | "female" | "other" | null;
  date_of_birth: string | null;
  section_id: string;
  roll_no: number | null;
  address: string | null;
  city: string | null;
  blood_group: string | null;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
  emergency_contact_relation: string | null;
  parents: ImportParent[];
};

export type RowResult = {
  /** 1-based row number in the file, excluding the header row. */
  rowNumber: number;
  errors: RowError[];
  student: NormalizedStudent | null;
};

export type ValidationContext = {
  today: string;
  /** Admission numbers already in the school (any case). */
  existingAdmissionNos: ReadonlySet<string>;
  /** class name (canonical) → section name → section id */
  sections: ReadonlyMap<string, ReadonlyMap<string, string>>;
};

export type ImportSummary = {
  total: number;
  ready: number;
  withErrors: number;
  byCode: Partial<Record<ImportErrorCode, number>>;
};

const key = (s: string) => s.trim().toUpperCase();

/** Validate every row. Pure and deterministic, so it runs identically on review and on import. */
export function validateImportRows(rows: readonly ImportRow[], ctx: ValidationContext): RowResult[] {
  const seen = new Map<string, number>();
  return rows.map((row, i) => validateRow(row, i + 1, ctx, seen));
}

function validateRow(row: ImportRow, rowNumber: number, ctx: ValidationContext, seen: Map<string, number>): RowResult {
  const errors: RowError[] = [];
  const err = (field: ImportField | null, code: ImportErrorCode, detail?: string) =>
    errors.push({ field, code, message: detail ? `${ERROR_CODES[code]}: ${detail}` : ERROR_CODES[code] });

  // Admission number
  const admission = row.admission_no?.trim() ?? "";
  if (!admission) err("admission_no", "missing_admission_no");
  else {
    const k = key(admission);
    const firstRow = seen.get(k);
    if (ctx.existingAdmissionNos.has(k)) err("admission_no", "duplicate_admission_no", `${admission} already exists in the school`);
    else if (firstRow !== undefined) err("admission_no", "duplicate_admission_no", `${admission} also appears in row ${firstRow}`);
    else seen.set(k, rowNumber);
  }

  // Name
  let first = row.first_name?.trim() ?? "";
  let last = row.last_name?.trim() ?? "";
  if (!first && row.full_name?.trim()) ({ first, last } = splitName(row.full_name));
  if (!first) err("full_name", "missing_name");

  // Class and section
  let sectionId: string | null = null;
  const classRaw = row.class?.trim() ?? "";
  if (!classRaw) err("class", "missing_class");
  else {
    const parsed = normalizeClass(classRaw);
    const sectionsOfClass = parsed ? ctx.sections.get(parsed.className) : undefined;
    if (!parsed || !sectionsOfClass) err("class", "unknown_class", `"${classRaw}"`);
    else {
      const sectionRaw = row.section?.trim() ? normalizeSection(row.section) : parsed.section;
      if (sectionRaw) sectionId = sectionsOfClass.get(sectionRaw) ?? null;
      else if (sectionsOfClass.size === 1) sectionId = [...sectionsOfClass.values()][0]!;
      if (!sectionId) {
        err("section", "unknown_section", row.section?.trim() ? `"${row.section}" in class ${parsed.className}` : `none given for class ${parsed.className}`);
      }
    }
  }

  // Date of birth
  let dob: string | null = null;
  if (row.date_of_birth?.trim()) {
    dob = normalizeDob(row.date_of_birth, ctx.today);
    if (!dob) err("date_of_birth", "invalid_dob", `"${row.date_of_birth}"`);
  }

  // Optional values: a bad one is an error, never dropped silently (ADR-0012).
  const optional = <T>(field: ImportField, code: ImportErrorCode, normalize: (raw: string) => T | null): T | null => {
    const raw = row[field]?.trim();
    if (!raw) return null;
    const value = normalize(raw);
    if (value === null) err(field, code, `"${raw}"`);
    return value;
  };
  const gender = optional("gender", "invalid_gender", normalizeGender);
  const bloodGroup = optional("blood_group", "invalid_blood_group", normalizeBloodGroup);
  const rollNo = optional("roll_no", "invalid_roll_no", normalizeRollNo);

  // Phones and emails
  const phoneOf = (field: ImportField) => optional(field, "invalid_phone", normalizeIndianMobile);
  const emailOf = (field: ImportField) => optional(field, "invalid_email", (raw) => (isValidEmail(raw) ? raw.toLowerCase() : null));
  const fatherPhone = phoneOf("father_phone");
  const motherPhone = phoneOf("mother_phone");
  const guardianPhone = phoneOf("guardian_phone");
  const emergencyPhone = phoneOf("emergency_contact_phone");
  const fatherEmail = emailOf("father_email");
  const motherEmail = emailOf("mother_email");

  // Contact details need someone to belong to.
  const needsName = (name: ImportField, ...details: ImportField[]) => {
    const given = details.filter((f) => row[f]?.trim());
    if (given.length && !row[name]?.trim()) err(name, "missing_contact_name", given.map((f) => `"${row[f]!.trim()}"`).join(", "));
  };
  needsName("father_name", "father_phone", "father_email");
  needsName("mother_name", "mother_phone", "mother_email");
  needsName("guardian_name", "guardian_phone");
  needsName("emergency_contact_name", "emergency_contact_phone");

  if (errors.length > 0 || !sectionId) return { rowNumber, errors, student: null };

  const parents: ImportParent[] = [];
  if (row.father_name?.trim()) parents.push({ full_name: row.father_name.trim(), phone: fatherPhone, email: fatherEmail, relation: "father", is_primary: false });
  if (row.mother_name?.trim()) parents.push({ full_name: row.mother_name.trim(), phone: motherPhone, email: motherEmail, relation: "mother", is_primary: false });
  if (row.guardian_name?.trim()) parents.push({ full_name: row.guardian_name.trim(), phone: guardianPhone, email: null, relation: "guardian", is_primary: false });
  if (parents[0]) parents[0].is_primary = true;

  return {
    rowNumber,
    errors,
    student: {
      admission_no: admission,
      first_name: first,
      last_name: last,
      gender: gender,
      date_of_birth: dob,
      section_id: sectionId,
      roll_no: rollNo,
      address: row.address?.trim() || null,
      city: row.city?.trim() || null,
      blood_group: bloodGroup,
      emergency_contact_name: row.emergency_contact_name?.trim() || null,
      emergency_contact_phone: emergencyPhone,
      emergency_contact_relation: null,
      parents,
    },
  };
}

export function summarizeImport(results: readonly RowResult[], skipped: ReadonlySet<number> = new Set()): ImportSummary {
  const byCode: Partial<Record<ImportErrorCode, number>> = {};
  let ready = 0;
  let withErrors = 0;
  for (const r of results) {
    if (skipped.has(r.rowNumber)) continue;
    if (r.errors.length === 0) ready++;
    else {
      withErrors++;
      for (const code of new Set(r.errors.map((e) => e.code))) byCode[code] = (byCode[code] ?? 0) + 1;
    }
  }
  return { total: results.length, ready, withErrors, byCode };
}

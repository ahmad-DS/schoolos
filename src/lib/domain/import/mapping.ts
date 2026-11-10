import type { ColumnMapping, ImportField } from "./fields";

const SYNONYMS: Record<ImportField, string[]> = {
  admission_no: ["admissionno", "admissionnumber", "admno", "admnno", "admission", "srno", "scholarno", "enrollmentno", "regno", "registrationno"],
  full_name: ["name", "studentname", "fullname", "nameofstudent", "student"],
  first_name: ["firstname", "fname", "givenname"],
  last_name: ["lastname", "lname", "surname", "familyname"],
  roll_no: ["rollno", "rollnumber", "roll"],
  class: ["class", "grade", "std", "standard", "classname"],
  section: ["section", "sec", "division", "div"],
  gender: ["gender", "sex"],
  date_of_birth: ["dob", "dateofbirth", "birthdate", "birthday"],
  father_name: ["fathername", "fathersname", "father"],
  father_phone: ["fatherphone", "fathermobile", "fathercontact", "fatherphoneno", "fathersmobile", "fathersphone"],
  father_email: ["fatheremail", "fathersemail"],
  mother_name: ["mothername", "mothersname", "mother"],
  mother_phone: ["motherphone", "mothermobile", "mothercontact", "mothersmobile", "mothersphone"],
  mother_email: ["motheremail", "mothersemail"],
  guardian_name: ["guardianname", "guardian", "parentname", "parent"],
  guardian_phone: ["guardianphone", "guardianmobile", "parentphone", "parentmobile", "contactno", "mobile", "phone", "mobileno", "phoneno"],
  address: ["address", "residentialaddress", "homeaddress", "addr"],
  city: ["city", "town"],
  blood_group: ["bloodgroup", "blood"],
  emergency_contact_name: ["emergencycontact", "emergencycontactname", "emergencyname"],
  emergency_contact_phone: ["emergencyphone", "emergencycontactphone", "emergencymobile", "emergencyno"],
};

export const normaliseHeader = (h: string) => h.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Suggest a target field for each header. Each field is used at most once. */
export function suggestMapping(headers: readonly string[]): ColumnMapping {
  const used = new Set<ImportField>();
  const mapping: ColumnMapping = {};
  // Exact synonym matches first, then "starts with" matches.
  for (const pass of ["exact", "prefix"] as const) {
    for (const header of headers) {
      if (mapping[header]) continue;
      const h = normaliseHeader(header);
      const field = (Object.keys(SYNONYMS) as ImportField[]).find(
        (f) =>
          !used.has(f) &&
          SYNONYMS[f].some((s) => (pass === "exact" ? h === s : h.length > 3 && (h.startsWith(s) || s.startsWith(h)))),
      );
      if (field) {
        mapping[header] = field;
        used.add(field);
      }
    }
  }
  for (const header of headers) mapping[header] ??= null;
  return mapping;
}

/** Problems with a mapping that block validation (missing required targets, double use). */
export function mappingProblems(mapping: ColumnMapping): string[] {
  const targets = Object.values(mapping).filter((v): v is ImportField => !!v);
  const problems: string[] = [];
  if (!targets.includes("admission_no")) problems.push("Map a column to Admission No.");
  if (!targets.includes("class")) problems.push("Map a column to Class.");
  if (!targets.includes("full_name") && !targets.includes("first_name")) {
    problems.push("Map a column to Student name or First name.");
  }
  const dupes = targets.filter((t, i) => targets.indexOf(t) !== i);
  for (const d of new Set(dupes)) problems.push(`More than one column is mapped to "${d}".`);
  return problems;
}

/** Apply a mapping to raw rows (header → value) and trim values. */
export function applyMapping(rows: readonly Record<string, string>[], mapping: ColumnMapping) {
  return rows.map((raw) => {
    const out: Partial<Record<ImportField, string>> = {};
    for (const [header, field] of Object.entries(mapping)) {
      if (!field) continue;
      const value = (raw[header] ?? "").toString().trim();
      if (value) out[field] = value;
    }
    return out;
  });
}

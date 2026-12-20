/** Target fields an import column can map to. */
export const IMPORT_FIELDS = [
  { key: "admission_no", label: "Admission No.", required: true },
  { key: "full_name", label: "Student name (full)", required: false },
  { key: "first_name", label: "First name", required: false },
  { key: "last_name", label: "Last name", required: false },
  { key: "roll_no", label: "Roll No.", required: false },
  { key: "class", label: "Class", required: true },
  { key: "section", label: "Section", required: false },
  { key: "gender", label: "Gender", required: false },
  { key: "date_of_birth", label: "Date of birth", required: false },
  { key: "father_name", label: "Father name", required: false },
  { key: "father_phone", label: "Father phone", required: false },
  { key: "father_email", label: "Father email", required: false },
  { key: "mother_name", label: "Mother name", required: false },
  { key: "mother_phone", label: "Mother phone", required: false },
  { key: "mother_email", label: "Mother email", required: false },
  { key: "guardian_name", label: "Guardian name", required: false },
  { key: "guardian_phone", label: "Guardian phone", required: false },
  { key: "address", label: "Address", required: false },
  { key: "city", label: "City", required: false },
  { key: "blood_group", label: "Blood group", required: false },
  { key: "emergency_contact_name", label: "Emergency contact name", required: false },
  { key: "emergency_contact_phone", label: "Emergency contact phone", required: false },
] as const;

export type ImportField = (typeof IMPORT_FIELDS)[number]["key"];
export type ImportRow = Partial<Record<ImportField, string>>;
/** header (as in the file) → target field, or null to ignore the column */
export type ColumnMapping = Record<string, ImportField | null>;

export const IMPORT_LIMITS = { maxBytes: 5 * 1024 * 1024, maxRows: 5000 } as const;

export const ERROR_CODES = {
  missing_admission_no: "Missing admission number",
  duplicate_admission_no: "Duplicate admission number",
  invalid_phone: "Invalid phone number",
  missing_class: "Missing class",
  unknown_class: "Unknown class",
  unknown_section: "Unknown section",
  invalid_dob: "Invalid date of birth",
  missing_name: "Missing student name",
  invalid_email: "Invalid email",
  invalid_gender: "Invalid gender",
  invalid_blood_group: "Invalid blood group",
  invalid_roll_no: "Invalid roll number",
  missing_contact_name: "Contact details without a name",
} as const;
export type ImportErrorCode = keyof typeof ERROR_CODES;

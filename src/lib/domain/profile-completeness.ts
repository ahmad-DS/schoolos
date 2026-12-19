/**
 * Student profile completeness. The item list MUST match the flags summed in
 * public.student_metrics.profile_missing_count (migration *_phase2.sql).
 */
export type ProfileFlags = {
  has_photo: boolean;
  has_dob: boolean;
  has_gender: boolean;
  has_address: boolean;
  has_blood_group: boolean;
  has_emergency_contact: boolean;
  has_parent: boolean;
  has_parent_phone: boolean;
  has_parent_email: boolean;
  docs_missing: number;
};

export type ProfileItemKey =
  | "photo"
  | "date_of_birth"
  | "gender"
  | "address"
  | "blood_group"
  | "emergency_contact"
  | "parent"
  | "parent_phone"
  | "parent_email"
  | "documents";

export const PROFILE_ITEMS: readonly { key: ProfileItemKey; label: string; done: (f: ProfileFlags) => boolean }[] = [
  { key: "photo", label: "Student photo", done: (f) => f.has_photo },
  { key: "date_of_birth", label: "Date of birth", done: (f) => f.has_dob },
  { key: "gender", label: "Gender", done: (f) => f.has_gender },
  { key: "address", label: "Address", done: (f) => f.has_address },
  { key: "blood_group", label: "Blood group", done: (f) => f.has_blood_group },
  { key: "emergency_contact", label: "Emergency contact", done: (f) => f.has_emergency_contact },
  { key: "parent", label: "Linked parent or guardian", done: (f) => f.has_parent },
  { key: "parent_phone", label: "Parent phone number", done: (f) => f.has_parent_phone },
  { key: "parent_email", label: "Parent email", done: (f) => f.has_parent_email },
  { key: "documents", label: "Required documents", done: (f) => f.docs_missing === 0 },
];

export type Completeness = {
  percent: number;
  done: number;
  total: number;
  missing: { key: ProfileItemKey; label: string }[];
};

export function profileCompleteness(flags: ProfileFlags): Completeness {
  const missing = PROFILE_ITEMS.filter((i) => !i.done(flags)).map(({ key, label }) => ({ key, label }));
  const total = PROFILE_ITEMS.length;
  const done = total - missing.length;
  return { percent: Math.round((done / total) * 100), done, total, missing };
}

/** Same percentage from the SQL missing count (directory rows). */
export function completenessFromMissingCount(missingCount: number): number {
  const total = PROFILE_ITEMS.length;
  return Math.round(((total - Math.min(Math.max(missingCount, 0), total)) / total) * 100);
}

/**
 * Documents every student must provide. Transfer certificate from Class 2 up.
 * MUST match app.required_documents() (migration *_count_missing_documents.sql).
 */
export function requiredDocuments(gradeLevel: number | null): DocumentType[] {
  const base: DocumentType[] = ["birth_certificate", "aadhaar_card", "address_proof", "passport_photo"];
  return gradeLevel !== null && gradeLevel >= 2 ? [...base, "transfer_certificate"] : base;
}

export type DocumentType =
  | "birth_certificate"
  | "aadhaar_card"
  | "transfer_certificate"
  | "report_card"
  | "address_proof"
  | "medical_certificate"
  | "passport_photo";

export const DOCUMENT_LABELS: Record<DocumentType, string> = {
  birth_certificate: "Birth certificate",
  aadhaar_card: "Aadhaar card",
  transfer_certificate: "Transfer certificate",
  report_card: "Previous report card",
  address_proof: "Address proof",
  medical_certificate: "Medical certificate",
  passport_photo: "Passport-size photo",
};

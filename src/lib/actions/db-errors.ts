/** Map Postgres / PostgREST errors to specific, user-facing messages. */
type DbError = { code?: string; message?: string; details?: string | null } | null | undefined;

const UNIQUE_HINTS: [RegExp, string][] = [
  [/admission_no/, "This admission number is already used by another student."],
  [/student_documents_student_id_document_type/, "This document type is already on file for the student."],
  [/unique.*email|email.*unique/, "This email address is already in use."],
];

export function dbErrorMessage(error: DbError, action: string): string {
  if (!error) return `Couldn't ${action}.`;
  const text = `${error.message ?? ""} ${error.details ?? ""}`;
  switch (error.code) {
    case "23505":
      return UNIQUE_HINTS.find(([re]) => re.test(text))?.[1] ?? `Couldn't ${action}: a record with these details already exists.`;
    case "42501":
      return `You don't have permission to ${action}.`;
    case "23503":
      return `Couldn't ${action}: a linked record (class, section or parent) no longer exists. Refresh and try again.`;
    case "23514":
    case "22P02":
    case "22007":
    case "22008":
    case "22001":
      return `Couldn't ${action}: one of the values has an invalid format.`;
    case "PGRST116":
      return `Couldn't ${action}: the record was not found or you no longer have access to it.`;
    default:
      return `Couldn't ${action} (database error${error.code ? ` ${error.code}` : ""}). Please try again.`;
  }
}

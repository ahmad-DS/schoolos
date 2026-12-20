"use server";

import { z } from "zod";

import { createAction } from "@/lib/actions/create-action";
import { dbErrorMessage } from "@/lib/actions/db-errors";
import { fail, ok } from "@/lib/actions/result";
import { logActivity } from "@/lib/activity/log-activity";
import type { Session } from "@/lib/auth";
import { getScope, scopeAllows } from "@/lib/auth/scope";
import { DOCUMENT_LABELS, requiredDocuments, type DocumentType } from "@/lib/domain/profile-completeness";
import { rolesFor } from "@/lib/rbac/permissions";
import type { ServerSupabase } from "@/lib/supabase/server";
import { checkUpload, EXTENSION_FOR, MIME_FOR } from "@/lib/validation/file-signature";

import { studentUpdateSchema } from "./schemas";

const BUCKET = "student-files";
const MANAGE = rolesFor("students:manage");
const DOC_TYPES = Object.keys(DOCUMENT_LABELS) as [DocumentType, ...DocumentType[]];

/** Load a student the caller may see (RLS + scope). school_id comes from the session only. */
async function loadStudent(supabase: ServerSupabase, session: Session, id: string) {
  const { data, error } = await supabase
    .from("students")
    .select("id, section_id, photo_path, first_name, last_name, gender, date_of_birth, roll_no, blood_group, address, city, emergency_contact_name, emergency_contact_phone, emergency_contact_relation, student_notes(body), sections(classes(grade_level))")
    .eq("school_id", session.schoolId)
    .eq("id", id)
    .maybeSingle();
  if (error) return { found: false as const, error: dbErrorMessage(error, "load the student") };
  if (!data || !scopeAllows(await getScope(session), data)) {
    return { found: false as const, error: "This student was not found or you no longer have access." };
  }
  return { found: true as const, student: data };
}

/** Staff-only notes live outside `students`, which parents can read. Null deletes them. */
function saveNotes(supabase: ServerSupabase, session: Session, studentId: string, body: string | null) {
  const table = supabase.from("student_notes");
  return body === null
    ? table.delete().eq("school_id", session.schoolId).eq("student_id", studentId)
    : table.upsert({ school_id: session.schoolId, student_id: studentId, body, created_by: session.user.id }, { onConflict: "school_id,student_id" });
}

/** Storage errors are technical: log them and show a plain message. */
function storageFailure(action: string, error: { message: string } | null) {
  console.error(`[storage] failed to ${action}`, error?.message ?? "no file");
  return fail(`Couldn't ${action}. Please try again.`);
}

// ---------------------------------------------------------------------------
// Edit details
// ---------------------------------------------------------------------------
export const updateStudent = createAction({
  label: "update the student",
  roles: MANAGE,
  schema: studentUpdateSchema,
  handler: async ({ id, notes, ...details }, { supabase, session }) => {
    const loaded = await loadStudent(supabase, session, id);
    if (!loaded.found) return fail(loaded.error);
    const before = loaded.student as Record<string, unknown>;
    const changed = Object.keys(details).filter((k) => (before[k] ?? null) !== ((details as Record<string, unknown>)[k] ?? null));
    const notesChanged = notes !== undefined && notes !== (loaded.student.student_notes?.body ?? null);
    if (changed.length === 0 && !notesChanged) return ok({ changed: [] as string[] });

    // Two tables, so two writes, each logged once it succeeds: if the second fails, saving again completes it.
    const log = (fields: string[]) => logActivity(supabase, session, { action: "student.updated", entityType: "student", entityId: id, metadata: { fields } });
    if (changed.length > 0) {
      const { error } = await supabase.from("students").update(details).eq("school_id", session.schoolId).eq("id", id);
      if (error) return fail(dbErrorMessage(error, "update the student"));
      await log(changed);
    }
    if (notesChanged) {
      const { error } = await saveNotes(supabase, session, id, notes);
      if (error) return fail(dbErrorMessage(error, "save the notes"));
      await log(["notes"]);
    }
    return ok({ changed: notesChanged ? [...changed, "notes"] : changed });
  },
});

// ---------------------------------------------------------------------------
// Photo
// ---------------------------------------------------------------------------
const formDataSchema = z.custom<FormData>((v) => v instanceof FormData, "The upload was not sent as a form.");

function fileFrom(form: FormData, key = "file"): File | null {
  const v = form.get(key);
  return v instanceof File && v.size >= 0 ? v : null;
}

export const uploadStudentPhoto = createAction({
  label: "upload the photo",
  roles: MANAGE,
  schema: formDataSchema,
  handler: async (form, { supabase, session }) => {
    const id = z.uuid().safeParse(form.get("studentId"));
    if (!id.success) return fail("Couldn't upload the photo: the student id is missing.");
    const file = fileFrom(form);
    if (!file) return fail("Choose a photo to upload.");
    const checked = await checkUpload(file, "photo");
    if (!checked.ok) return fail(`Couldn't upload the photo: ${checked.error}`);

    const loaded = await loadStudent(supabase, session, id.data);
    if (!loaded.found) return fail(loaded.error);
    const path = `${session.schoolId}/students/${id.data}/photo/${crypto.randomUUID()}.${EXTENSION_FOR[checked.type]}`;
    const up = await supabase.storage.from(BUCKET).upload(path, checked.bytes, { contentType: MIME_FOR[checked.type], upsert: false });
    if (up.error) return storageFailure("upload the photo", up.error);

    const { error } = await supabase.from("students").update({ photo_path: path }).eq("school_id", session.schoolId).eq("id", id.data);
    if (error) {
      await supabase.storage.from(BUCKET).remove([path]);
      return fail(dbErrorMessage(error, "save the photo"));
    }
    const old = loaded.student.photo_path;
    if (old && old.startsWith(`${session.schoolId}/students/`)) await supabase.storage.from(BUCKET).remove([old]);
    await logActivity(supabase, session, { action: "student.photo_updated", entityType: "student", entityId: id.data, metadata: { replaced: !!old } });
    return ok({ path });
  },
});

export const removeStudentPhoto = createAction({
  label: "remove the photo",
  roles: MANAGE,
  schema: z.object({ studentId: z.uuid() }),
  handler: async ({ studentId }, { supabase, session }) => {
    const loaded = await loadStudent(supabase, session, studentId);
    if (!loaded.found) return fail(loaded.error);
    const old = loaded.student.photo_path;
    if (!old) return fail("This student has no photo to remove.");
    const { error } = await supabase.from("students").update({ photo_path: null }).eq("school_id", session.schoolId).eq("id", studentId);
    if (error) return fail(dbErrorMessage(error, "remove the photo"));
    // Shared demo placeholders are never deleted.
    if (old.startsWith(`${session.schoolId}/students/`)) await supabase.storage.from(BUCKET).remove([old]);
    await logActivity(supabase, session, { action: "student.photo_removed", entityType: "student", entityId: studentId });
    return ok(null);
  },
});

// ---------------------------------------------------------------------------
// Documents
// ---------------------------------------------------------------------------
export const uploadStudentDocument = createAction({
  label: "upload the document",
  roles: MANAGE,
  schema: formDataSchema,
  handler: async (form, { supabase, session }) => {
    const id = z.uuid().safeParse(form.get("studentId"));
    const type = z.enum(DOC_TYPES).safeParse(form.get("documentType"));
    if (!id.success || !type.success) return fail("Couldn't upload the document: the student or document type is missing.");
    const file = fileFrom(form);
    if (!file) return fail("Choose a file to upload.");
    const checked = await checkUpload(file, "document");
    if (!checked.ok) return fail(`Couldn't upload the ${DOCUMENT_LABELS[type.data].toLowerCase()}: ${checked.error}`);

    const loaded = await loadStudent(supabase, session, id.data);
    if (!loaded.found) return fail(loaded.error);

    const { data: existing } = await supabase
      .from("student_documents")
      .select("id, file_path")
      .eq("school_id", session.schoolId)
      .eq("student_id", id.data)
      .eq("document_type", type.data)
      .maybeSingle();

    const path = `${session.schoolId}/students/${id.data}/documents/${type.data}-${crypto.randomUUID()}.${EXTENSION_FOR[checked.type]}`;
    const up = await supabase.storage.from(BUCKET).upload(path, checked.bytes, { contentType: MIME_FOR[checked.type], upsert: false });
    if (up.error) return storageFailure("upload the document", up.error);

    const row = { status: "submitted" as const, file_path: path, verified_by: null, verified_at: null };
    const { error } = existing
      ? await supabase.from("student_documents").update(row).eq("id", existing.id).eq("school_id", session.schoolId)
      : await supabase.from("student_documents").insert({ ...row, school_id: session.schoolId, student_id: id.data, document_type: type.data, created_by: session.user.id });
    if (error) {
      await supabase.storage.from(BUCKET).remove([path]);
      return fail(dbErrorMessage(error, "save the document"));
    }
    const old = existing?.file_path;
    if (old && old.startsWith(`${session.schoolId}/students/`)) await supabase.storage.from(BUCKET).remove([old]);
    await logActivity(supabase, session, {
      action: "student.document_uploaded",
      entityType: "student",
      entityId: id.data,
      metadata: { document_type: type.data, replaced: !!old },
    });
    return ok({ path });
  },
});

export const removeStudentDocument = createAction({
  label: "delete the document",
  roles: MANAGE,
  schema: z.object({ studentId: z.uuid(), documentType: z.enum(DOC_TYPES) }),
  handler: async ({ studentId, documentType }, { supabase, session }) => {
    const loaded = await loadStudent(supabase, session, studentId);
    if (!loaded.found) return fail(loaded.error);
    const { data: existing, error: readError } = await supabase
      .from("student_documents")
      .select("id, file_path")
      .eq("school_id", session.schoolId)
      .eq("student_id", studentId)
      .eq("document_type", documentType)
      .maybeSingle();
    if (readError) return fail(dbErrorMessage(readError, "delete the document"));
    if (!existing?.file_path) return fail(`There is no ${DOCUMENT_LABELS[documentType].toLowerCase()} on file to delete.`);

    const { error } = await supabase
      .from("student_documents")
      .update({ status: "missing", file_path: null, verified_by: null, verified_at: null })
      .eq("id", existing.id)
      .eq("school_id", session.schoolId);
    if (error) return fail(dbErrorMessage(error, "delete the document"));
    if (existing.file_path.startsWith(`${session.schoolId}/students/`)) await supabase.storage.from(BUCKET).remove([existing.file_path]);
    await logActivity(supabase, session, { action: "student.document_removed", entityType: "student", entityId: studentId, metadata: { document_type: documentType } });
    return ok(null);
  },
});

/** Short-lived signed link to view a document. Any role that can see the student. */
export const getDocumentLink = createAction({
  label: "open the document",
  roles: rolesFor("students:view"),
  schema: z.object({ studentId: z.uuid(), documentType: z.enum(DOC_TYPES) }),
  handler: async ({ studentId, documentType }, { supabase, session }) => {
    const loaded = await loadStudent(supabase, session, studentId);
    if (!loaded.found) return fail(loaded.error);
    const grade = loaded.student.sections?.classes?.grade_level ?? null;
    if (!requiredDocuments(grade).includes(documentType)) return fail("This document isn't required for this student.");
    const { data } = await supabase
      .from("student_documents")
      .select("file_path")
      .eq("school_id", session.schoolId)
      .eq("student_id", studentId)
      .eq("document_type", documentType)
      .maybeSingle();
    if (!data?.file_path) return fail(`No ${DOCUMENT_LABELS[documentType].toLowerCase()} has been uploaded yet.`);
    const { data: signed, error } = await supabase.storage.from(BUCKET).createSignedUrl(data.file_path, 120);
    if (error || !signed) return storageFailure("open the document", error);
    return ok({ url: signed.signedUrl });
  },
});

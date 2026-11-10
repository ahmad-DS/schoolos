# ADR-0011: Private Storage bucket for student photos and documents

- **Status:** Accepted
- **Date:** 2026-11-11

## Context
Student photos and identity documents (Aadhaar, birth certificate) are sensitive personal data. They must never be publicly addressable, and they must follow the same visibility rules as the student record.

## Decision
- **One private bucket,** `student-files`, with a 5 MB limit and the MIME allow-list PDF, JPEG, PNG and WebP. Paths:
  - `{school_id}/students/{student_id}/photo/{uuid}.{ext}`
  - `{school_id}/students/{student_id}/documents/{type}-{uuid}.{ext}`
  - `{school_id}/demo/…` for shared seed placeholders only
- **Storage RLS mirrors the student record.** The first folder segment must equal `app.current_school_id()`. Admins can read the whole school, teachers the folders of students in their sections, and parents the folders of their own children. Inserts, updates and deletes are admin-only.
- **Uploads go through server actions.** The server checks size and magic bytes (`lib/validation/file-signature.ts`), never trusting the browser's MIME type or extension. Files get a fresh UUID name, and the old file is removed after the database row is updated.
- **Viewing uses short-lived signed URLs:** 1 hour for photos rendered in pages, 2 minutes for document views opened on demand.

## Consequences
- No public URLs exist; a leaked link expires.
- Virus scanning isn't done yet. If parents can upload later, add scanning (an edge function or a third-party service) before files become visible to staff.

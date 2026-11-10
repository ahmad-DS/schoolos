# ADR-0007: Client-generated UUIDs for attendance records

- **Status:** Accepted
- **Date:** 2026-11-10

## Context
Teachers take attendance on phones in classrooms with patchy connectivity. Offline capture with later sync needs idempotent writes.

## Decision
- `attendance` holds one register per section per date, with `unique (section_id, date)`.
- `attendance_records.id` is a UUID that the **client** generates. The server default `gen_random_uuid()` exists only for seeds. Sync is `upsert … on conflict (id)`, so replays are harmless.
- `unique (attendance_id, student_id)` prevents double marking.
- `attendance_records` carries `school_id` and `section_id`. A composite FK `(school_id, attendance_id, section_id) → attendance(school_id, id, section_id)` keeps them consistent, which lets teacher RLS filter on `section_id` without a join.
- Status is the enum `attendance_status`: `present`, `absent`, `late`, `leave`.

## Consequences
- A future IndexedDB outbox can replay safely.
- Conflict policy (last write wins compared with register lock) is decided in Phase 2.

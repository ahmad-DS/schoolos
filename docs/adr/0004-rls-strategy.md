# ADR-0004: RLS through security-definer helpers in a private `app` schema

- **Status:** Accepted
- **Date:** 2026-11-10

## Context
Policies need the caller's school, role, assigned sections and linked children. Inline subqueries against RLS-protected tables cause recursion and per-row cost.

## Decision
- Helpers live in schema `app`, which is not exposed through PostgREST. They are `stable security definer` with `search_path = ''`:
  - `current_school_id()`
  - `has_role(app_role[])`
  - `is_school_admin()`
  - `is_staff()`
  - `teacher_section_ids()`
  - `parent_student_ids()`
- Policies always wrap helpers as `(select app.fn())`, so the planner runs them once per statement as an InitPlan.
- Policies are written per command: `select`, `insert`, `update`, `delete`. There are no `for all` shortcuts, so intent is explicit.
- Visibility rules:
  - principal and admin: their whole school
  - teacher: school-wide reference data, plus students and attendance only for their sections
  - parent: their linked children and those children's records, plus their own notifications
- RLS limits rows, not columns. Anything a parent must not see about their child goes in its own table, as office notes do in `student_notes`.
- `activity_logs` is append-only. Users can insert rows for themselves, and only school admins can read.
- The service role bypasses RLS and is confined to `lib/supabase/admin.ts`, the seed and scripts.

## Consequences
- Policies stay short and fast, and the logic is centralised in a handful of functions.
- Security-definer functions must stay minimal and keep `search_path = ''`.
- `pnpm test:rls` must pass in CI before any migration merges.

## Alternatives considered
- **JWT-only claims:** see ADR-0003.
- **Views with `security_invoker`:** more objects to maintain, and no real gain over this.

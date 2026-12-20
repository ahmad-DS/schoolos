# ADR-0010: Security-invoker SQL read functions with thresholds as parameters

- **Status:** Accepted
- **Date:** 2026-11-11

## Context
The dashboard, directory and search need aggregates: attendance %, absence streaks, profile flags, per-section totals. They also need server-side filtering, sorting and pagination over them. Doing this in TypeScript would mean fetching every attendance record for every request. Putting thresholds in SQL would duplicate the business rules.

## Decision
- **Read functions in `public`.** They are `student_metrics`, `student_directory`, `section_overview`, `dashboard_summary` and `global_search`, written as `language sql stable SECURITY INVOKER`. RLS on the underlying tables therefore applies to the caller, and a teacher's `student_directory()` only ever contains their sections.
- **Raw metrics only.** The functions return counts, rates, streaks and boolean completeness flags. Thresholds (3-day streak, 80% low attendance) come from `lib/domain/attendance.ts` and are passed in as arguments. TypeScript turns the raw numbers into labels, tones and risk levels.
- **One flag list, mirrored.** The completeness flags in `student_metrics` mirror `PROFILE_ITEMS` in `lib/domain/profile-completeness.ts`. A unit test pins the item count, and both files reference each other. The required documents are mirrored the same way, in `app.required_documents()` and `requiredDocuments()`.
- **Current academic year.** `section_overview`, `dashboard_summary` and the class results of `global_search` cover `app.current_academic_session_id()` only. Reports cover every year.
- **Submitted registers only.** Drafts never count towards attendance.
- **PostgREST on top.** The directory filters, sorts and paginates on the function result (`.rpc(...).select().ilike().order().range()` with `count: 'exact'`).
- **Restricted execution.** `execute` is revoked from `anon` and granted to `authenticated`.

## Consequences
- One round trip per screen, and RLS correctness carries over to every aggregate.
- The functions compute over the whole visible school on each call. That's fine at hundreds to low thousands of students. Beyond that, add a `p_student_id` parameter, or a nightly materialised `student_metrics` refreshed after attendance submission.
- Changing a completeness item needs a migration plus a domain change in the same PR.

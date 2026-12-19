# ADR-0013: Saving attendance registers

- **Status:** Accepted
- **Date:** 2026-12-19

## Context
ADR-0007 left the conflict policy open. Two people (a class teacher and a subject teacher, or the office) can have the same register open.

## Decision
- **No silent overwrite.** The form sends the register's `updated_at` as loaded. The action claims the register with a compare-and-swap on it and refuses a stale save.
- **Draft until complete.** A new register is inserted as `draft`, its records are written in one upsert, then it becomes `submitted`. No schema change or SQL function is needed.
- **Who can change which day:** teachers, today only; principal and admin, the last 30 days. Never the future.
- Record ids are generated on the server for now. The offline outbox will supply them from the client, as ADR-0007 describes.

## Consequences
- RLS also limits teachers to today, in the school's time zone, so the API can't bypass it. The 30-day window for principal and admin is enforced in the server action only.
- The save is not one transaction: a failure can leave a draft, or a correction without its audit entry. Saving again completes it.
- An offline outbox will need its own answer for stale saves.

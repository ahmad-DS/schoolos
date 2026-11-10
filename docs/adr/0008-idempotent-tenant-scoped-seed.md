# ADR-0008: Idempotent, tenant-scoped TypeScript seed

- **Status:** Accepted
- **Date:** 2026-11-10

## Context
The demo runs on a hosted Supabase project. `supabase db reset --linked` wipes everything, and "Reset Demo Data" must be a safe, repeatable button later.

## Decision
- `supabase/seed/seed.ts` runs through `pnpm seed`, using the service role.
- The demo school has a fixed id. A run deletes only that school (tenant tables cascade from `schools`) and its demo auth users (`@demo.school`), then rebuilds them.
- Faker runs with a fixed seed and the `en_IN` locale, so data is deterministic. Dates are relative to today in `Asia/Kolkata`.
- Inserts are batched (500 rows).

## Consequences
- Safe to run repeatedly against hosted. Other tenants are never touched.
- The same module can later back a "Reset Demo Data" admin action.

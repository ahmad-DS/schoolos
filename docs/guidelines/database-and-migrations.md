# Database and migration guidelines

## Changing the schema
1. `pnpm exec supabase migration new <verb_noun>`, e.g. `add_fee_tables`.
2. Write forward-only SQL. Never edit a migration that has been pushed to a shared project.
3. Apply it locally with `pnpm db:reset:local`, or push to hosted with `pnpm db:push` (run `pnpm exec supabase link` once first).
4. Run `pnpm db:types` and commit the regenerated `src/types/database.ts`.
5. Run `pnpm test:rls`.

## Table conventions
- `id uuid primary key default gen_random_uuid()`.
- Tenant tables have `school_id uuid not null references schools(id) on delete cascade` and `unique (school_id, id)`.
- References to tenant rows are composite: `foreign key (school_id, student_id) references students (school_id, id)`. For nullable references use `on delete set null (student_id)`, the column-list form in Postgres 15+, so `school_id` is never nulled.
- `created_at timestamptz not null default now()`, `updated_at` likewise, plus a `set_updated_at` trigger.
- `created_by uuid references users(id) on delete set null` where a human creates the row.
- Use enums for closed sets (roles, statuses). Adding a value is `alter type … add value` in its own migration.
- Use `date` for calendar days (attendance) and `timestamptz` for instants. The school time zone lives in `schools.timezone`.
- Every FK column gets an index, with `school_id` leading in composite indexes.
- Soft state uses a `status` enum (`active/inactive/...`). There's no `deleted_at` unless a feature needs restore.

## Functions
- Helper functions go in the `app` schema. Use `security definer` only when needed, always with `set search_path = ''` and fully qualified names.
- Revoke `execute` from `public` and grant only to `authenticated` or `service_role` explicitly.

## Data
- Seed data is TypeScript (`supabase/seed/seed.ts`), idempotent and scoped to the demo school id.
- All demo data is fictional. Never import a real school's data into a shared environment.

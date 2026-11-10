# Coding guidelines

## TypeScript
- `strict` is on. No `any`; use `unknown` and narrow. No non-null `!` except on env vars that `lib/env.ts` has already validated.
- Types for database rows come from `src/types/database.ts` (`pnpm db:types`). Never hand-write row shapes.
- Validate every external input (forms, search params, CSV rows, webhook bodies) with Zod. Schemas live in `features/<x>/schemas.ts`, and form types are `z.infer<typeof schema>`.

## Next.js and React
- Server Components by default. Add `"use client"` only for interaction (state, effects, event handlers), and push it to the smallest leaf.
- Session and cookie reads happen only inside `<Suspense>` (ADR-0009). Tenant and user data is never cached; see [caching.md](caching.md).
- Every route segment has `loading.tsx`, and `(app)` and the root have `error.tsx`.
- Pages call `requireRole(...)` first. Server actions use `createAction()` (ADR-0006), never a bare `"use server"` function that writes data.
- Import server-only modules (`lib/supabase/server`, `lib/supabase/admin`, `lib/auth/*`) only from server code. They import `server-only` to enforce this.

## Feature modules
```
src/features/<feature>/
  components/    UI specific to the feature
  queries.ts     reads (server-only, user-scoped Supabase client, RLS applies)
  actions.ts     mutations via createAction()
  schemas.ts     Zod schemas shared by form and action
```
- Features never import another feature's internals. Promote shared code to `lib/` or `components/`.
- Business rules (thresholds, risk scoring, completeness) go in `lib/domain` as pure functions with no I/O, so they can be unit-tested.

## Data access
- Use the user-scoped client (`createServerSupabase()`) so RLS applies. Always also filter by `school_id` explicitly, both for index use and readability.
- `createAdminSupabase()` (service role) is allowed only in `supabase/seed`, `scripts/` and explicitly reviewed system jobs.
- Select explicit columns. Paginate lists (default 25, max 100).

## Errors, logging and telemetry
- Expected failures return `{ ok: false, error }` and are shown with Toast or Alert. Unexpected failures throw and are caught by `error.tsx`.
- `logActivity()` records an audit trail of who did what to which entity. Call it for every state-changing action.
- `track()` records product analytics (events named `noun_verb`, e.g. `login_succeeded`). Never put PII in event properties.

## Naming
- Files use `kebab-case.tsx` and components use `PascalCase`. Hooks start with `useX`. Server actions are verbs (`markAttendance`).
- Product copy uses the spec's vocabulary (School, Section, Class Teacher, Parent). UI says "Student", never "Pupil".

## Secrets
- Never commit secrets. `.env.local` is git-ignored, and `.env.example` documents every variable.
- Only `NEXT_PUBLIC_*` variables reach the browser. The service-role key never does.

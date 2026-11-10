# SchoolOS Architecture (Phase 1)

SchoolOS is a multi-tenant School Operations OS for small and mid-sized private schools in India. Phase 1 delivers the foundation: schema, tenancy, auth, RBAC, design system, app shell and demo data. Decisions are recorded in [`docs/adr/`](adr/), and working rules live in [`docs/guidelines/`](guidelines/).

> **Spec status:** `SPEC.md` was not available when Phase 1 was built. Items marked **(A)** are assumptions to check against the spec.

## 1. System overview

```
Browser ── Next.js 16 (App Router, React 19, Cache Components)
             ├─ proxy.ts           refresh Supabase session, redirect unauthenticated → /login
             ├─ Server Components  read through features/*/queries.ts (user-scoped client, RLS on)
             ├─ Server Actions     createAction(): requireRole → Zod → handler → logActivity
             └─ lib/supabase/admin  service role, used ONLY by seed, scripts and system jobs
                      │
Supabase (hosted) ── Postgres 17 + RLS ── Auth (email/password) ── Storage (Phase 2+)
```

- **One app, feature modules** ([ADR-0001](adr/0001-single-app-feature-modules.md)): `src/features/<feature>/{components,actions.ts,queries.ts,schemas.ts}`. A feature may import from `lib/`, `components/` and `types/`, never from another feature's internals.
- **Pure domain logic** in `src/lib/domain` has no React, Next or Supabase imports, so it can be unit-tested and reused by workers or a mobile app later.
- **Cache Components on** ([ADR-0009](adr/0009-cache-components-and-session-reads.md)): session reads happen only inside `<Suspense>` boundaries. The authenticated shell streams in, and static chrome prerenders.

## 2. Tenancy and security model

Shared database, shared schema, with `school_id` on every tenant row ([ADR-0002](adr/0002-shared-schema-tenancy.md)). There are three layers of isolation:

1. **Composite foreign keys.** Every tenant table has `UNIQUE (school_id, id)`, and children reference `(school_id, parent_id)`, so a row can never point at another tenant's row, even through a bug or the service role.
2. **Row Level Security** on every tenant table ([ADR-0004](adr/0004-rls-strategy.md)). Policies call `security definer` helpers in the private `app` schema, wrapped in `(select …)` so Postgres evaluates them once per statement:
   - `app.current_school_id()` reads the `active_school_id` claim from `app_metadata`, verifies an active membership, and falls back to the user's first membership.
   - `app.has_role(app_role[])`, `app.is_school_admin()`, `app.is_staff()`
   - `app.teacher_section_ids()` returns the sections the user teaches, via `staff_section_assignments` plus class-teacher assignments.
   - `app.parent_student_ids()` returns the user's linked children, via `student_parents`.
3. **Application checks.** `requireRole()` runs in every protected page and server action. These checks are for UX and defence in depth; RLS is the authority.

Users and roles ([ADR-0003](adr/0003-memberships-and-active-school.md)): `auth.users` 1:1 `public.users` (profile) 1:N `school_memberships(school_id, user_id, role)`. One login can hold several roles in several schools. A session acts in one active school. When a user holds several roles there, the effective role follows the priority principal > admin > teacher > parent **(A)**.

## 3. Schema (see `supabase/migrations/`)

| Area | Tables |
|---|---|
| Tenancy and identity | `schools`, `users`, `school_memberships` |
| Academic structure | `academic_sessions`, `classes`, `sections` |
| People | `staff`, `staff_section_assignments`, `students`, `parents`, `student_parents`, `student_documents` |
| Attendance | `attendance` (one register per section per day, `UNIQUE(section_id, date)`), `attendance_records` (client-generated UUID PK, status `present/absent/late/leave`) |
| Communication | `message_templates`, `messages`, `message_recipients` **(A)** |
| Work | `tasks` **(A)**, `notifications` |
| Telemetry | `activity_logs` (audit, append-only), `analytics_events` (product analytics), `feedback` |

Conventions: uuid PKs, `created_at`/`updated_at` maintained by the `app.set_updated_at()` trigger on every table, `created_by → users` where a human creates the row, Postgres enums for closed sets, and `jsonb` only for open-ended metadata. `attendance_records` denormalises `section_id`, which a composite FK keeps consistent, so teacher RLS needs no join ([ADR-0007](adr/0007-offline-ready-attendance.md)).

## 4. Auth flow

`AuthProvider` interface (`lib/auth/provider.ts`) with a `SupabaseAuthProvider` implementation ([ADR-0005](adr/0005-auth-provider-abstraction.md)). The login server action signs in, then runs `logActivity('auth.login')` and `track('login')`, then redirects to `/dashboard`. `getSession()` is memoised per request with React `cache()` and returns `{ user, role, roles, schoolId, school }`. It verifies the JWT with `getClaims()`. `proxy.ts` refreshes cookies and denies by default: every path except `/`, `/login` and static assets requires a session. Public sign-up is disabled.

## 5. Route map

| Route | Roles | Phase 1 content |
|---|---|---|
| `/` (marketing) | public | Landing page |
| `/login` (auth) | public | Login form, demo credentials, one-click demo login per role |
| `/dashboard` | all | EmptyState |
| `/students`, `/attendance`, `/communication`, `/notifications` | all (scoped by RLS) | EmptyState |
| `/tasks` | principal, admin, teacher | EmptyState |
| `/reports`, `/staff`, `/classes`, `/activity`, `/settings` | principal, admin | EmptyState |

The navigation config (`lib/rbac/navigation.ts`) derives from the permission map, so the menu and route guards cannot drift apart.

## 6. Component map

- `components/ui/`: shadcn/ui (Radix, "nova") primitives restyled with SchoolOS tokens, plus the design-system wrappers `Modal`, `Drawer`, `EmptyState`, `ConfirmDialog`, `StatusBadge`, `Toast` (Sonner) and the rest.
- `components/layout/`: `AppShell` (server), `Sidebar` (desktop ≥ md), `BottomNav` and "More" sheet (mobile), `TopBar`, `GlobalSearch` (prototype placeholder; `/` focuses it), `UserMenu`, `PageHeader`.
- Tokens are defined in `src/app/globals.css`: a neutral palette, one accent (indigo), and status colours `danger/warning/caution/success`, which map to red/orange/yellow/green.

## 7. Dependencies

Required stack: next, react, typescript, tailwindcss, shadcn/ui (`radix-ui`, `class-variance-authority`, `cn`, `tw-animate-css`, `sonner`), `@supabase/supabase-js`, `@supabase/ssr`, zod, react-hook-form, lucide-react, recharts (installed, unused), date-fns, papaparse, exceljs (replaced `xlsx@0.18.5`, which has known advisories), `@faker-js/faker` (dev).

Additions, each with its reason:
- `@hookform/resolvers`: the Zod ↔ react-hook-form bridge.
- `server-only`: a build-time guard against importing server code into client bundles.
- `tsx`, `dotenv` (dev): run the TypeScript seed and RLS test with `.env.local`.
- `supabase` (dev): CLI pinned per project.

## 8. Environments and scripts

`.env.local` (see `.env.example`) holds the Supabase URL, publishable/anon key, service-role key (server and scripts only), and the demo password. Scripts:
- `pnpm db:push` applies migrations to the linked project.
- `pnpm db:types` regenerates `src/types/database.ts`.
- `pnpm seed` resets and rebuilds the demo school idempotently ([ADR-0008](adr/0008-idempotent-tenant-scoped-seed.md)).
- `pnpm test:rls` runs the cross-tenant isolation test.

## 9. Assumptions (to verify against SPEC.md)

1. Tables beyond the brief (`student_documents`, `messages`, `message_recipients`, `tasks`) and their columns are inferred.
2. Role priority when one user holds several roles in a school is principal > admin > teacher > parent.
3. Emergency contact is stored as fields on `students`, not as a separate table.
4. Teachers see the students and attendance of their assigned sections only. Parents see their linked children, those children's attendance, and their own notifications only.
5. The academic year runs April to March, and the time zone is `Asia/Kolkata`.
6. Landing and login copy is placeholder text written to the brief, not to spec sections 7 and 41.

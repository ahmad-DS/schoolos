# SchoolOS Architecture

SchoolOS is a multi-tenant School Operations OS for small and mid-sized private schools in India. Phase 1 laid the foundation: schema, tenancy, auth, RBAC, the design system, the app shell and demo data. Phase 2 adds the Dashboard, Students and the student profile, global search, Classes & Sections, and Student Import. Phases 3 to 5 add attendance marking, absence alerts, messaging, tasks, reports, staff, settings, notifications and the activity log. Decisions live in [`docs/adr/`](adr/), and working rules in [`docs/guidelines/`](guidelines/).

> **Spec status:** `SPEC.md` has not been provided. Items marked **(A)** are assumptions, listed in §9.

## 1. System overview

```
Browser ── Next.js 16 (App Router, React 19, Cache Components)
             ├─ proxy.ts            refresh session; redirect unauthenticated → /login (optimistic only)
             ├─ Server Components   features/*/queries.ts → user-scoped Supabase client (RLS on)
             ├─ Server Actions      createAction(): requireRole → Zod → handler → typed result + audit
             └─ lib/supabase/admin  service role: seed, scripts, reviewed system jobs ONLY
                      │
Supabase ── Postgres 17 (RLS, security-invoker read functions) ── Auth ── Storage (private bucket)
```

- **Feature modules** ([ADR-0001](adr/0001-single-app-feature-modules.md)): each lives in `src/features/<name>/{components,actions.ts,queries.ts,schemas.ts}`. The current modules are auth, dashboard, students, search, classes, attendance, import, communication, tasks, reports, school and notifications.
- **Business rules** live in `src/lib/domain` as pure TypeScript functions with unit tests: attendance rate, consecutive absences, risk, profile completeness, the school pulse and KPIs, and import validation. Components and SQL hold no thresholds.
- **Cache Components on** ([ADR-0009](adr/0009-cache-components-and-session-reads.md)). Session reads call `connection()` and run inside `<Suspense>`. Tenant data is never cached ([caching.md](guidelines/caching.md)).

## 2. Tenancy and security

- **One shared schema,** with `school_id` on every tenant row ([ADR-0002](adr/0002-shared-schema-tenancy.md)). Isolation is enforced in three places:
  1. **Composite foreign keys** on `(school_id, id)`, so a row can't reference another tenant's data.
  2. **RLS on every table** ([ADR-0004](adr/0004-rls-strategy.md)). It uses security-definer helpers in the private `app` schema:
     - `current_school_id`, `has_role`, `is_school_admin`, `is_staff`
     - `teacher_section_ids`, `teacher_student_ids`
     - `parent_student_ids`, `parent_section_ids`
  3. **`requireRole()`** in every page, action and route handler, plus a per-request **scope** (`lib/auth/scope.ts`). The query layer re-applies the teacher-section and parent-children filters as defence in depth.
- **Never trusted from the client:** `school_id` and the actor. Both come from the session or `app.current_school_id()`. A student id from another school, or outside the user's scope, returns the same 404 as an unknown id.
- **Users and roles** ([ADR-0003](adr/0003-memberships-and-active-school.md)): `auth.users` 1:1 `users` 1:N `school_memberships(school_id, user_id, role)`. A session acts in one active school. The effective role is the highest one held: principal > admin > teacher > parent **(A)**.
- **Files** ([ADR-0011](adr/0011-student-files-storage.md)) live in the private bucket `student-files` at `{school_id}/students/{student_id}/{photo|documents}/…`:
  - Storage RLS mirrors student visibility.
  - Writes are admin-only.
  - Files are served through signed URLs that expire after 1 hour for photos and 2 minutes for documents.
  - Uploads are validated on the server by size and magic bytes.

## 3. Schema (`supabase/migrations/`)

| Area | Tables |
|---|---|
| Tenancy and identity | `schools`, `users`, `school_memberships` |
| Academic | `academic_sessions`, `classes`, `sections`, `staff`, `staff_section_assignments` |
| Students | `students`, `parents`, `student_parents`, `student_documents`, `student_notes` (staff only), `student_imports`, `student_import_errors` |
| Attendance | `attendance` (`UNIQUE(section_id, date)`), `attendance_records` (client UUID PK; `present/absent/late/leave`) |
| Communication | `message_templates`, `messages` (`direction` outbound/inbound, `replied_at`), `message_recipients` **(A)** |
| Work and telemetry | `tasks` **(A)**, `notifications`, `activity_logs`, `analytics_events`, `feedback` |

**Read model** ([ADR-0010](adr/0010-sql-read-functions.md)): `student_metrics`, `student_directory`, `section_overview`, `dashboard_summary` and `global_search`.
- They are `SECURITY INVOKER`, so RLS applies inside them.
- They return raw metrics only. Thresholds from `lib/domain` are passed in as parameters.

**Write path for imports** ([ADR-0012](adr/0012-import-pipeline.md)): `import_students(...)`.
- It writes students, parents, links, the run record, the errors and the audit entry in **one transaction**.
- It checks `is_school_admin()` itself, rather than relying on the caller.

## 4. Request flows

- **Login.** The server action signs in, then `logActivity('auth.login')` and `track('login_succeeded')` run. The user is then redirected to `homeFor(role)`: `/dashboard` for principal and admin, `/classes` for teachers, `/portal` for parents.
- **Reads.** Each page calls `requireRole(...rolesFor(permission))`, then a `queries.ts` function (RLS plus scope), then renders on the server. List filters live in the URL query string.
- **Writes.** Every write goes through `createAction({ label, roles, schema, handler })`, which authorises, then validates with Zod, then runs the handler. Database errors map to specific messages (`lib/actions/db-errors.ts`). Student edits, photo and document changes, class-teacher changes, attendance registers and imports write to `activity_logs`.
- **Analytics.** The events are `login_succeeded`, `logout`, `student_view`, `student_search`, `attendance_submitted` and `student_import` (parsed, validated, imported). Properties never include personal data.

## 5. Route map

| Route | Roles | Content |
|---|---|---|
| `/`, `/login` | public | Landing page; login with demo accounts |
| `/dashboard` | principal, admin | Command center: KPIs, school pulse, Needs Attention deep links, today by section. Teachers and parents are redirected. |
| `/portal` | parent | Children cards (minimal parent portal) |
| `/students` | all (scoped) | Directory: server-side search, URL filters, sort, 25 per page |
| `/students/[id]` | all (scoped) | Profile with tabs (`?tab=`): overview, personal, parents, attendance, communication, documents, activity (admins only) |
| `/students/import` (+ `/template`) | principal, admin | Five-step import wizard, template and 500-row sample |
| `/classes`, `/classes/[sectionId]` | principal, admin, teacher (own sections) | Sections by class, today's %, class-teacher reassignment (admins) |
| `/attendance`, `/attendance/[sectionId]` | principal, admin, teacher (own sections) | Daily register: mark all, submit, correct ([ADR-0013](adr/0013-attendance-register-saves.md)). Saving alerts parents of absent students in the app ([ADR-0014](adr/0014-absence-alerts.md)). Parents get a link to their children |
| `/communication` | all (parents: own messages) | Send, reply and filter messages ([ADR-0015](adr/0015-messaging-and-reports.md)) |
| `/tasks` | staff | Create, assign and complete tasks; teachers create their own |
| `/reports` (+ `/export`) | principal, admin | Attendance by section for a date range; CSV exports |
| `/staff`, `/settings`, `/activity` | principal, admin | Staff list (read-only), school details, audit log |
| `/notifications` | all | The user's own alerts |

## 6. Components

- **`components/ui`:** the shadcn/ui primitives, plus `Modal`, `Drawer` (bottom sheet on mobile), `ConfirmDialog`, `EmptyState`, `StatusBadge`, `StatCard`, `FilterTabs`, `PagePagination` and `UserAvatar`.
- **`components/layout`:** `AppShell`, `Sidebar`, `BottomNav` (four items plus "More"), `TopBar`, `GlobalSearch` (a combobox: `/` focuses it, arrow keys move, Enter opens, Esc closes), `PageHeader`.

## 7. Dependencies

These are all from the required stack. The full list is in `package.json`. Additions beyond the brief, with reasons:
- `@hookform/resolvers`: connects Zod and react-hook-form.
- `server-only`: a build guard that keeps server code out of the browser.
- `tsx` and `dotenv`: run the scripts.
- `supabase`: the CLI, pinned per project.
- `vitest`: unit tests.
- `@playwright/test`: end-to-end tests.
- `exceljs`: replaced `xlsx@0.18.5` because of its advisories. Only exceljs's plain values are read.

## 8. Scripts

- `pnpm dev`, `pnpm build`, `pnpm lint`, `pnpm typecheck`
- `pnpm test` runs the unit tests and `pnpm test:e2e` runs Playwright. E2E expects seeded data; it starts or reuses `localhost:3100`.
- `pnpm test:rls` runs the cross-tenant and role-scope checks against `.env.local`, or against the file named in `ENV_FILE`.
- `pnpm seed` rebuilds the demo school and its Storage files. It's idempotent.
- `pnpm import:sample` regenerates the 500-row import sample.
- `pnpm db:push` and `pnpm db:types` update the hosted project.
- `pnpm db:reset:local` and `pnpm db:types:local` do the same for the local stack.

## 9. Assumptions (to verify against SPEC.md)

1. **Inferred schema.** Tables and columns beyond the brief are inferred: `student_documents`, `messages`, `message_recipients`, `tasks` and the inbound-message fields.
2. **Role priority.** A user holding several roles acts as the highest: principal > admin > teacher > parent. "Admin only" features are also open to principals.
3. **Emergency contact** is stored as fields on `students`.
4. **Attendance rules:**
   - The look-back window is 30 days.
   - Late counts as present.
   - Leave is excluded from the denominator and ends an absence streak.
   - At risk means 3 or more consecutive absences, or attendance below 80%. Critical means below 70%, or a streak combined with attendance below 80%.
5. **Profile completeness** is 10 equally weighted items: photo, date of birth, gender, address, blood group, emergency contact, a linked parent, a parent phone, a parent email, and all required documents. The required documents are the birth certificate, Aadhaar card, address proof and passport photo, plus a transfer certificate from Class 2 up.
6. **KPI definitions:**
   - Pending actions = open tasks + sections that haven't submitted today's attendance.
   - Unresolved issues = unanswered parent messages + students on an absence streak + overdue tasks.
   - Messages sent counts school messages over the last 7 days.
7. **Personal details fields** are those in §12 of the spec as inferred: name, gender, date of birth, roll number, blood group, address, city, emergency contact and notes.
8. **School settings.** The academic year runs April to March, and the time zone is `Asia/Kolkata`.

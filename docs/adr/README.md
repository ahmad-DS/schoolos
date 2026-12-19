# Architecture Decision Records

We record every decision that is hard to reverse or that shapes how code gets written. Copy `0000-template.md`, take the next number, and open it in the same PR as the change. An accepted ADR is never edited: supersede it with a new one and update both statuses.

| # | Decision | Status |
|---|---|---|
| [0001](0001-single-app-feature-modules.md) | Single Next.js app organised by feature modules | Accepted |
| [0002](0002-shared-schema-tenancy.md) | Shared-schema multi-tenancy keyed by `school_id` | Accepted |
| [0003](0003-memberships-and-active-school.md) | School memberships and an active school per session | Accepted |
| [0004](0004-rls-strategy.md) | RLS through security-definer helpers in a private `app` schema | Accepted |
| [0005](0005-auth-provider-abstraction.md) | `AuthProvider` interface over Supabase Auth | Accepted |
| [0006](0006-server-actions-via-create-action.md) | All mutations go through `createAction()` | Accepted |
| [0007](0007-offline-ready-attendance.md) | Client-generated UUIDs for attendance records | Accepted |
| [0008](0008-idempotent-tenant-scoped-seed.md) | Idempotent, tenant-scoped TypeScript seed | Accepted |
| [0009](0009-cache-components-and-session-reads.md) | Keep Cache Components on; read sessions inside Suspense | Accepted |
| [0010](0010-sql-read-functions.md) | Security-invoker SQL read functions; thresholds passed from the domain | Accepted |
| [0011](0011-student-files-storage.md) | Private Storage bucket for student photos and documents | Accepted |
| [0012](0012-import-pipeline.md) | Import: server parsing, two-pass validation, one transaction | Accepted |
| [0013](0013-attendance-register-saves.md) | Attendance saves: no silent overwrite, draft until complete | Accepted |
| [0014](0014-absence-alerts.md) | In-app absence alerts, sent when a register is saved | Accepted |
| [0015](0015-messaging-and-reports.md) | Messaging through checked database functions; reports as CSV | Accepted |

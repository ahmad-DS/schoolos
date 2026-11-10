# Testing guidelines

| Layer | Tool | Where | What |
|---|---|---|---|
| Domain rules | Vitest (`pnpm test`) | `src/lib/**/__tests__/*.test.ts` | Every function in `lib/domain` and `lib/validation`: thresholds, edge cases, the import sample summary |
| Data isolation | `pnpm test:rls` | `supabase/tests/rls.test.ts` | Cross-tenant reads and writes, teacher and parent scope, SQL read functions, Storage |
| User journeys | Playwright (`pnpm test:e2e`) | `e2e/*.spec.ts` | Happy paths at desktop and 375px widths |

## Rules
- **Unit tests for every new business rule** in `lib/domain`. Components may not contain rules, so they don't need unit tests.
- **New tables, policies or read functions get RLS cases.** Cover at least one cross-tenant read, one cross-tenant write, and the narrowest role that should be denied.
- **End-to-end tests use roles and accessible names** (`getByRole`, `getByLabel`), never CSS classes. Tests that write data clean up after themselves (see `student-import.spec.ts`) and run only on the desktop project.
- **Prepare the data first.** Run `pnpm seed` before `pnpm test:e2e` and `pnpm test:rls`. Both read `.env.local`, or the file named in `ENV_FILE`.
- **Definition of done** for a screen: loading, empty and error states, and no horizontal overflow at 375px.

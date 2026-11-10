# Git workflow

- `main` is always deployable. Work on short-lived branches named `feat/…`, `fix/…`, `chore/…` or `docs/…`.
- Use Conventional Commits: `feat(attendance): add bulk mark present`.
- Keep each PR to one concern, with a description covering what changed, why, how it was tested, and any ADR or migration.

## Definition of done
- [ ] `pnpm build` and `pnpm lint` pass.
- [ ] If the schema changed: a migration was added, `pnpm db:types` was regenerated, the RLS checklist is ticked and `pnpm test:rls` passes.
- [ ] Every new mutation uses `createAction()` and calls `logActivity()`.
- [ ] Loading, empty and error states exist for new screens, and they've been checked at 375px.
- [ ] Docs are updated (ARCHITECTURE, a new ADR if a decision was made).
- [ ] No secrets, real personal data or `console.log` left in.

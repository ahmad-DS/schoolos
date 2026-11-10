# ADR-0009: Keep Cache Components on; read sessions inside Suspense

- **Status:** Accepted
- **Date:** 2026-11-10

## Context
Next.js 16 scaffolds with `cacheComponents: true`. With it on, reading `cookies()` outside a `<Suspense>` boundary is a build error, and every authenticated read is request-time.

## Decision
- Keep it on; it's the framework's direction and gives instant static shells.
- `(app)/layout.tsx` renders static chrome and wraps the session-dependent shell (navigation filtered by role, user menu, page content) in `<Suspense>` with a skeleton.
- Pages read the session through `requireRole()` inside that boundary. Each route also has a `loading.tsx`.
- Proxy (formerly middleware) performs only an optimistic redirect for missing sessions. Authorisation happens in `requireRole()` and RLS.
- `experimental.authInterrupts` is enabled so `forbidden()` renders a 403 page for role mismatches.

## Consequences
- Per-user data must never use plain `'use cache'`. Use `'use cache: private'`, or pass an id into an unexported cached function.
- A regression to blocking session reads fails the build, which is a useful guard.

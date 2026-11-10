# ADR-0006: All mutations go through `createAction()`

- **Status:** Accepted
- **Date:** 2026-11-10

## Context
Each server action must authorise, validate, handle errors consistently and usually audit. Hand-rolled actions forget steps.

## Decision
`lib/actions/create-action.ts` exports `createAction({ roles | public, schema, handler })`:
1. Resolve the session and enforce `roles` (`requireRole`).
2. Parse input with the Zod `schema`.
3. Run `handler({ input, session, supabase })`.
4. Return a discriminated `ActionResult<T>` (`{ ok: true, data }` or `{ ok: false, error, fieldErrors? }`).

Unexpected errors are logged server-side and returned as a generic message. Navigation errors (`redirect`, `forbidden`) are re-thrown. Route handlers are reserved for webhooks and file downloads.

## Consequences
- A predictable contract for forms (react-hook-form plus `fieldErrors`).
- Actions are thin. Business rules belong in `lib/domain`, and data access in `queries.ts` or the handler.

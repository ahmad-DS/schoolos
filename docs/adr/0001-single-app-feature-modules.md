# ADR-0001: Single Next.js app organised by feature modules

- **Status:** Accepted
- **Date:** 2026-11-10

## Context
SchoolOS is a prototype that must grow into a product, and a parent mobile app and background jobs are likely later. A monorepo (Turborepo) would give hard package boundaries but adds tooling cost before we have a second consumer.

## Decision
One Next.js app. Code is organised by feature (`src/features/<name>/{components,actions.ts,queries.ts,schemas.ts}`) on top of shared layers:
- `lib/domain`: pure business rules, no I/O
- `lib/rbac`, `lib/auth`, `lib/supabase`: platform code
- `components/ui` and `components/layout`: the design system

Import rules: features never import each other's internals. Anything shared moves to `lib/` or `components/`. `lib/domain` imports nothing from React, Next or Supabase.

## Consequences
- Fast iteration, a single build and a single deploy.
- Turning `lib/domain`, `types/` and `supabase/` into packages later is a mechanical move, because they already have no app dependencies.
- The boundaries are enforced by review and the guidelines, not by tooling. An ESLint boundaries plugin can be added if drift appears.

## Alternatives considered
- **Turborepo now:** better isolation, but premature with one app.
- **Layered folders (all components / all actions):** scatters each feature across the tree and scales poorly.

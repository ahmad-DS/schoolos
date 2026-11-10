# ADR-0002: Shared-schema multi-tenancy keyed by `school_id`

- **Status:** Accepted
- **Date:** 2026-11-10

## Context
The target is hundreds to thousands of small schools, each with a few hundred to a few thousand students. Per-tenant databases or schemas multiply migrations and connection pools.

## Decision
One database and one schema. Every tenant table carries `school_id uuid not null`. Isolation is layered:
1. **Composite FKs.** Each tenant table declares `unique (school_id, id)`, and references use `(school_id, x_id) → parent(school_id, id)`, so cross-tenant references are impossible at the data level.
2. **RLS** on every tenant table (ADR-0004).
3. **App checks** with `requireRole()`.

Indexes lead with `school_id`.

## Consequences
- One migration path, and cheap onboarding (a school is just a row).
- Every new table must follow the RLS checklist (`docs/guidelines/rls-checklist.md`).
- A noisy-neighbour or data-residency school later means sharding by `school_id`, which this keying already permits.

## Alternatives considered
- **Schema per tenant:** strong isolation, but migrations become N× and the Supabase API exposes only a fixed set of schemas.
- **Database per tenant:** the cost and operational overhead aren't justified at this scale.

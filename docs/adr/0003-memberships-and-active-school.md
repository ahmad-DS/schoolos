# ADR-0003: School memberships and an active school per session

- **Status:** Accepted
- **Date:** 2026-11-10

## Context
A teacher may also be a parent at the same school, and school chains will want one login across branches. A single `users.role` and `users.school_id` cannot express either.

## Decision
- `public.users` holds the global profile (1:1 with `auth.users`, created by a trigger).
- `school_memberships(school_id, user_id, role, status)` grants roles, with `unique (school_id, user_id, role)`.
- The session's school is `auth.users.raw_app_meta_data.active_school_id`. Only the service role can write `app_metadata`, and Supabase signs it into the JWT, so no custom access-token hook is needed on the hosted project.
- `app.current_school_id()` trusts the claim only if an active membership exists. Without a claim, it falls back to the user's oldest active membership.
- The effective role in the active school follows the priority principal > admin > teacher > parent. A role switcher is a later feature.

## Consequences
- RLS reads the school from the JWT (cheap) and verifies it with one indexed lookup per statement.
- Switching school means a server action that updates `app_metadata` and then calls `refreshSession()`.
- Role is resolved from the table, not the JWT, so revoking a role takes effect immediately.

## Alternatives considered
- **`users.role` and `users.school_id`:** simpler, but needs a migration the first time someone holds two roles.
- **Custom access-token hook:** puts the role in the JWT, but needs manual dashboard setup on hosted projects and makes revocations lag until token refresh.

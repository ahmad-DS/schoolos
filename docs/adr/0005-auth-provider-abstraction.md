# ADR-0005: `AuthProvider` interface over Supabase Auth

- **Status:** Accepted
- **Date:** 2026-11-10

## Context
Indian schools may later need phone OTP or WhatsApp login, or SSO for chains. Supabase calls scattered across the app would make such a change expensive.

## Decision
`lib/auth/provider.ts` defines `AuthProvider` with `signInWithPassword`, `signOut` and `getVerifiedUserId`. `SupabaseAuthProvider` implements it on the request-scoped server client. App code depends on `getAuthProvider()` and `getSession()`, never on `supabase.auth` directly, except in `proxy.ts`, which must refresh cookies.

`getSession()` verifies the JWT with `getClaims()`, loads the profile and memberships through RLS, and is memoised per request with React `cache()`.

## Consequences
- Adding OTP is a new method plus an implementation.
- Supabase's RLS still relies on Supabase JWTs. Switching to a non-Supabase identity provider would require third-party auth integration; the interface localises that change but does not remove it.

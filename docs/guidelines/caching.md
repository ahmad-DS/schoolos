# Caching rules (Cache Components is on)

Next.js 16 runs with `cacheComponents: true`. A cached function's result can be served to **anyone whose request produces the same cache key**, so a careless `"use cache"` on tenant data is a cross-tenant data leak that RLS cannot stop: the database is never queried.

## Rules
1. **Default: do not cache tenant- or user-specific data.** Queries in `features/*/queries.ts` run per request, through the user-scoped Supabase client, so RLS applies every time.
2. Any function that reads tenant or user data and uses `"use cache"`, `"use cache: remote"`, `unstable_cache`, `cacheTag` or `cacheLife` **must include both `school_id` and the caller's role in its cache key**, i.e. as explicit arguments, plus the user id if results differ per user (teacher sections, parent children). Keep such a function unexported, and call it only from an exported wrapper that resolves the session itself (never take `schoolId` from the caller).
3. A cached scope cannot read `cookies()`, so it cannot use the user-scoped Supabase client. That means a cached tenant query would have to use the service role, which bypasses RLS. This is the main reason rule 1 is the default; any exception needs an ADR.
4. `"use cache: private"` (browser-only, per session) is allowed for session-derived values, but never for data shared with other users.
5. Never put PII (names, phones, emails) in cache keys or tags. They are stored in plain text.
6. Static, non-tenant content (marketing pages, enums, the navigation config) may be cached freely.

## Review checklist
- [ ] No `"use cache"` in `features/*/queries.ts` unless it follows rule 2, with an ADR.
- [ ] `grep -rn "use cache" src` shows nothing new that touches Supabase.

# RLS checklist (every new table)

A PR adding or altering a table must tick every box.

- [ ] `alter table … enable row level security;`
- [ ] The table has `school_id` (or is explicitly global and documented as such in the migration).
- [ ] `unique (school_id, id)`, and FKs to tenant tables are composite on `(school_id, …)`.
- [ ] Separate policies for `select`, `insert`, `update` and `delete`, each `to authenticated`. Omitting a command means it's denied, which is fine when that's intentional.
- [ ] Each policy starts with `school_id = (select app.current_school_id())`.
- [ ] Role checks use `(select app.is_school_admin())`, `(select app.is_staff())` or `(select app.has_role(array[...]::app_role[]))`, always wrapped in `(select …)`.
- [ ] Teacher scope uses `section_id in (select app.teacher_section_ids())`, and parent scope uses `student_id in (select app.parent_student_ids())`.
- [ ] `insert` and `update` policies have a `with check` that pins `school_id`, so a user can't move a row to another tenant.
- [ ] No policy references `auth.users` or another RLS table directly; go through an `app.*` helper.
- [ ] Indexes support the policy predicates (`school_id`, `section_id`, `student_id`).
- [ ] No query on the table is cached (`"use cache"`, `unstable_cache`) unless the cache key includes `school_id` **and** role, as described in [caching.md](caching.md). The default is no caching for tenant data.
- [ ] `pnpm test:rls` is extended with a case for the new table and passes.

-- Row Level Security: helpers in the private `app` schema plus per-command
-- policies on every table. See docs/adr/0004-rls-strategy.md and
-- docs/guidelines/rls-checklist.md.
--
-- Helpers are SECURITY DEFINER (they bypass RLS, so there is no recursion) with
-- an empty search_path. Policies wrap them in (select ...) so they are
-- evaluated once per statement.

-- ---------------------------------------------------------------------------
-- Helper functions
-- ---------------------------------------------------------------------------

-- Active school: the app_metadata.active_school_id claim if the user holds an
-- active membership there, otherwise the user's oldest active membership.
create or replace function app.current_school_id()
returns uuid
language sql stable security definer
set search_path = ''
as $$
  select m.school_id
  from public.school_memberships m
  where m.user_id = auth.uid()
    and m.status = 'active'
  order by
    (m.school_id::text = coalesce(auth.jwt() -> 'app_metadata' ->> 'active_school_id', '')) desc,
    m.created_at
  limit 1
$$;

create or replace function app.has_role(roles public.app_role[])
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.school_memberships m
    where m.user_id = auth.uid()
      and m.status = 'active'
      and m.school_id = app.current_school_id()
      and m.role = any (roles)
  )
$$;

create or replace function app.is_school_admin()
returns boolean
language sql stable security definer
set search_path = ''
as $$ select app.has_role(array['principal', 'admin']::public.app_role[]) $$;

create or replace function app.is_staff()
returns boolean
language sql stable security definer
set search_path = ''
as $$ select app.has_role(array['principal', 'admin', 'teacher']::public.app_role[]) $$;

-- Schools the user belongs to (for a future school switcher).
create or replace function app.my_school_ids()
returns setof uuid
language sql stable security definer
set search_path = ''
as $$
  select m.school_id from public.school_memberships m
  where m.user_id = auth.uid() and m.status = 'active'
$$;

-- Sections the current user teaches (class teacher or subject assignment).
create or replace function app.teacher_section_ids()
returns setof uuid
language sql stable security definer
set search_path = ''
as $$
  with me as (
    select st.id, st.school_id
    from public.staff st
    where st.user_id = auth.uid()
      and st.status <> 'exited'
      and st.school_id = app.current_school_id()
      and app.has_role(array['teacher']::public.app_role[])
  )
  select s.id from public.sections s join me on s.class_teacher_id = me.id and s.school_id = me.school_id
  union
  select a.section_id from public.staff_section_assignments a join me on a.staff_id = me.id and a.school_id = me.school_id
$$;

-- Students in the current user's sections.
create or replace function app.teacher_student_ids()
returns setof uuid
language sql stable security definer
set search_path = ''
as $$
  select s.id from public.students s
  where s.school_id = app.current_school_id()
    and s.section_id in (select app.teacher_section_ids())
$$;

-- Parent records that belong to the current user.
create or replace function app.my_parent_ids()
returns setof uuid
language sql stable security definer
set search_path = ''
as $$
  select p.id from public.parents p
  where p.user_id = auth.uid()
    and p.school_id = app.current_school_id()
    and app.has_role(array['parent']::public.app_role[])
$$;

-- Children linked to the current user as parent.
create or replace function app.parent_student_ids()
returns setof uuid
language sql stable security definer
set search_path = ''
as $$
  select sp.student_id from public.student_parents sp
  where sp.school_id = app.current_school_id()
    and sp.parent_id in (select app.my_parent_ids())
$$;

-- Sections the current user's children are in.
create or replace function app.parent_section_ids()
returns setof uuid
language sql stable security definer
set search_path = ''
as $$
  select distinct s.section_id from public.students s
  where s.school_id = app.current_school_id()
    and s.id in (select app.parent_student_ids())
    and s.section_id is not null
$$;

-- Parents of students in the current teacher's sections.
create or replace function app.teacher_parent_ids()
returns setof uuid
language sql stable security definer
set search_path = ''
as $$
  select distinct sp.parent_id from public.student_parents sp
  where sp.school_id = app.current_school_id()
    and sp.student_id in (select app.teacher_student_ids())
$$;

-- Users who are members of the current school.
create or replace function app.school_user_ids()
returns setof uuid
language sql stable security definer
set search_path = ''
as $$
  select distinct m.user_id from public.school_memberships m
  where m.school_id = app.current_school_id()
$$;

revoke execute on all functions in schema app from public, anon;
grant execute on all functions in schema app to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Table privileges: explicit, never rely on defaults. anon gets nothing.
-- ---------------------------------------------------------------------------
revoke all on all tables in schema public from anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;

-- ---------------------------------------------------------------------------
-- Enable RLS on every table
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'schools', 'users', 'school_memberships', 'academic_sessions', 'classes',
    'staff', 'sections', 'staff_section_assignments', 'students', 'parents',
    'student_parents', 'student_documents', 'attendance', 'attendance_records',
    'message_templates', 'messages', 'message_recipients', 'tasks',
    'notifications', 'activity_logs', 'analytics_events', 'feedback'
  ] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- schools
-- ---------------------------------------------------------------------------
create policy schools_select on public.schools for select to authenticated
  using (id in (select app.my_school_ids()));
create policy schools_update on public.schools for update to authenticated
  using (id = (select app.current_school_id()) and (select app.is_school_admin()))
  with check (id = (select app.current_school_id()));

-- ---------------------------------------------------------------------------
-- users (global profiles)
-- ---------------------------------------------------------------------------
create policy users_select on public.users for select to authenticated
  using (
    id = (select auth.uid())
    or ((select app.is_staff()) and id in (select app.school_user_ids()))
  );
create policy users_update on public.users for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- school_memberships: own rows, or admins for their school.
-- Only a principal may grant principal/admin (prevents privilege escalation).
-- ---------------------------------------------------------------------------
create policy memberships_select on public.school_memberships for select to authenticated
  using (
    user_id = (select auth.uid())
    or (school_id = (select app.current_school_id()) and (select app.is_school_admin()))
  );
create policy memberships_insert on public.school_memberships for insert to authenticated
  with check (
    school_id = (select app.current_school_id())
    and (
      (select app.has_role(array['principal']::public.app_role[]))
      or ((select app.is_school_admin()) and role in ('teacher', 'parent'))
    )
  );
create policy memberships_update on public.school_memberships for update to authenticated
  using (school_id = (select app.current_school_id()) and (select app.is_school_admin()))
  with check (
    school_id = (select app.current_school_id())
    and (
      (select app.has_role(array['principal']::public.app_role[]))
      or role in ('teacher', 'parent')
    )
  );
create policy memberships_delete on public.school_memberships for delete to authenticated
  using (
    school_id = (select app.current_school_id())
    and (
      (select app.has_role(array['principal']::public.app_role[]))
      or ((select app.is_school_admin()) and role in ('teacher', 'parent'))
    )
  );

-- ---------------------------------------------------------------------------
-- Reference data readable by every member; writable by school admins:
-- academic_sessions, classes, sections, staff_section_assignments
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['academic_sessions', 'classes', 'sections', 'staff_section_assignments'] loop
    execute format($f$
      create policy %1$s_select on public.%1$I for select to authenticated
        using (school_id = (select app.current_school_id()));
      create policy %1$s_insert on public.%1$I for insert to authenticated
        with check (school_id = (select app.current_school_id()) and (select app.is_school_admin()));
      create policy %1$s_update on public.%1$I for update to authenticated
        using (school_id = (select app.current_school_id()) and (select app.is_school_admin()))
        with check (school_id = (select app.current_school_id()));
      create policy %1$s_delete on public.%1$I for delete to authenticated
        using (school_id = (select app.current_school_id()) and (select app.is_school_admin()));
    $f$, t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- staff: visible to staff; writable by school admins
-- ---------------------------------------------------------------------------
create policy staff_select on public.staff for select to authenticated
  using (school_id = (select app.current_school_id()) and (select app.is_staff()));
create policy staff_insert on public.staff for insert to authenticated
  with check (school_id = (select app.current_school_id()) and (select app.is_school_admin()));
create policy staff_update on public.staff for update to authenticated
  using (school_id = (select app.current_school_id()) and (select app.is_school_admin()))
  with check (school_id = (select app.current_school_id()));
create policy staff_delete on public.staff for delete to authenticated
  using (school_id = (select app.current_school_id()) and (select app.is_school_admin()));

-- ---------------------------------------------------------------------------
-- students: admins (all), teachers (their sections), parents (their children)
-- ---------------------------------------------------------------------------
create policy students_select on public.students for select to authenticated
  using (
    school_id = (select app.current_school_id())
    and (
      (select app.is_school_admin())
      or section_id in (select app.teacher_section_ids())
      or id in (select app.parent_student_ids())
    )
  );
create policy students_insert on public.students for insert to authenticated
  with check (school_id = (select app.current_school_id()) and (select app.is_school_admin()));
create policy students_update on public.students for update to authenticated
  using (school_id = (select app.current_school_id()) and (select app.is_school_admin()))
  with check (school_id = (select app.current_school_id()));
create policy students_delete on public.students for delete to authenticated
  using (school_id = (select app.current_school_id()) and (select app.is_school_admin()));

-- ---------------------------------------------------------------------------
-- parents
-- ---------------------------------------------------------------------------
create policy parents_select on public.parents for select to authenticated
  using (
    school_id = (select app.current_school_id())
    and (
      (select app.is_school_admin())
      or user_id = (select auth.uid())
      or id in (select app.teacher_parent_ids())
    )
  );
create policy parents_insert on public.parents for insert to authenticated
  with check (school_id = (select app.current_school_id()) and (select app.is_school_admin()));
create policy parents_update on public.parents for update to authenticated
  using (
    school_id = (select app.current_school_id())
    and ((select app.is_school_admin()) or user_id = (select auth.uid()))
  )
  with check (school_id = (select app.current_school_id()));
create policy parents_delete on public.parents for delete to authenticated
  using (school_id = (select app.current_school_id()) and (select app.is_school_admin()));

-- ---------------------------------------------------------------------------
-- student_parents and student_documents: same visibility as the student
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['student_parents', 'student_documents'] loop
    execute format($f$
      create policy %1$s_select on public.%1$I for select to authenticated
        using (
          school_id = (select app.current_school_id())
          and (
            (select app.is_school_admin())
            or student_id in (select app.teacher_student_ids())
            or student_id in (select app.parent_student_ids())
          )
        );
      create policy %1$s_insert on public.%1$I for insert to authenticated
        with check (school_id = (select app.current_school_id()) and (select app.is_school_admin()));
      create policy %1$s_update on public.%1$I for update to authenticated
        using (school_id = (select app.current_school_id()) and (select app.is_school_admin()))
        with check (school_id = (select app.current_school_id()));
      create policy %1$s_delete on public.%1$I for delete to authenticated
        using (school_id = (select app.current_school_id()) and (select app.is_school_admin()));
    $f$, t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- attendance registers
-- ---------------------------------------------------------------------------
create policy attendance_select on public.attendance for select to authenticated
  using (
    school_id = (select app.current_school_id())
    and (
      (select app.is_school_admin())
      or section_id in (select app.teacher_section_ids())
      or section_id in (select app.parent_section_ids())
    )
  );
create policy attendance_insert on public.attendance for insert to authenticated
  with check (
    school_id = (select app.current_school_id())
    and ((select app.is_school_admin()) or section_id in (select app.teacher_section_ids()))
  );
create policy attendance_update on public.attendance for update to authenticated
  using (
    school_id = (select app.current_school_id())
    and ((select app.is_school_admin()) or section_id in (select app.teacher_section_ids()))
  )
  with check (
    school_id = (select app.current_school_id())
    and ((select app.is_school_admin()) or section_id in (select app.teacher_section_ids()))
  );
create policy attendance_delete on public.attendance for delete to authenticated
  using (school_id = (select app.current_school_id()) and (select app.is_school_admin()));

-- ---------------------------------------------------------------------------
-- attendance records
-- ---------------------------------------------------------------------------
create policy attendance_records_select on public.attendance_records for select to authenticated
  using (
    school_id = (select app.current_school_id())
    and (
      (select app.is_school_admin())
      or section_id in (select app.teacher_section_ids())
      or student_id in (select app.parent_student_ids())
    )
  );
create policy attendance_records_insert on public.attendance_records for insert to authenticated
  with check (
    school_id = (select app.current_school_id())
    and ((select app.is_school_admin()) or section_id in (select app.teacher_section_ids()))
  );
create policy attendance_records_update on public.attendance_records for update to authenticated
  using (
    school_id = (select app.current_school_id())
    and ((select app.is_school_admin()) or section_id in (select app.teacher_section_ids()))
  )
  with check (
    school_id = (select app.current_school_id())
    and ((select app.is_school_admin()) or section_id in (select app.teacher_section_ids()))
  );
create policy attendance_records_delete on public.attendance_records for delete to authenticated
  using (school_id = (select app.current_school_id()) and (select app.is_school_admin()));

-- ---------------------------------------------------------------------------
-- message_templates: staff read, admins write
-- ---------------------------------------------------------------------------
create policy message_templates_select on public.message_templates for select to authenticated
  using (school_id = (select app.current_school_id()) and (select app.is_staff()));
create policy message_templates_insert on public.message_templates for insert to authenticated
  with check (school_id = (select app.current_school_id()) and (select app.is_school_admin()));
create policy message_templates_update on public.message_templates for update to authenticated
  using (school_id = (select app.current_school_id()) and (select app.is_school_admin()))
  with check (school_id = (select app.current_school_id()));
create policy message_templates_delete on public.message_templates for delete to authenticated
  using (school_id = (select app.current_school_id()) and (select app.is_school_admin()));

-- ---------------------------------------------------------------------------
-- messages: staff read all school messages; parents read messages sent to them
-- ---------------------------------------------------------------------------
create policy messages_select on public.messages for select to authenticated
  using (
    school_id = (select app.current_school_id())
    and (
      (select app.is_staff())
      or id in (
        select r.message_id from public.message_recipients r
        where r.parent_id in (select app.my_parent_ids())
      )
    )
  );
create policy messages_insert on public.messages for insert to authenticated
  with check (
    school_id = (select app.current_school_id())
    and (select app.is_staff())
    and created_by = (select auth.uid())
  );
create policy messages_update on public.messages for update to authenticated
  using (
    school_id = (select app.current_school_id())
    and ((select app.is_school_admin()) or created_by = (select auth.uid()))
  )
  with check (school_id = (select app.current_school_id()));
create policy messages_delete on public.messages for delete to authenticated
  using (school_id = (select app.current_school_id()) and (select app.is_school_admin()));

create policy message_recipients_select on public.message_recipients for select to authenticated
  using (
    school_id = (select app.current_school_id())
    and ((select app.is_staff()) or parent_id in (select app.my_parent_ids()))
  );
create policy message_recipients_insert on public.message_recipients for insert to authenticated
  with check (school_id = (select app.current_school_id()) and (select app.is_staff()));
create policy message_recipients_update on public.message_recipients for update to authenticated
  using (
    school_id = (select app.current_school_id())
    and ((select app.is_staff()) or parent_id in (select app.my_parent_ids()))
  )
  with check (school_id = (select app.current_school_id()));
create policy message_recipients_delete on public.message_recipients for delete to authenticated
  using (school_id = (select app.current_school_id()) and (select app.is_school_admin()));

-- ---------------------------------------------------------------------------
-- tasks: admins see all; others see what they created or are assigned
-- ---------------------------------------------------------------------------
create policy tasks_select on public.tasks for select to authenticated
  using (
    school_id = (select app.current_school_id())
    and (
      (select app.is_school_admin())
      or assignee_id = (select auth.uid())
      or created_by = (select auth.uid())
    )
  );
create policy tasks_insert on public.tasks for insert to authenticated
  with check (
    school_id = (select app.current_school_id())
    and (select app.is_staff())
    and created_by = (select auth.uid())
  );
create policy tasks_update on public.tasks for update to authenticated
  using (
    school_id = (select app.current_school_id())
    and (
      (select app.is_school_admin())
      or assignee_id = (select auth.uid())
      or created_by = (select auth.uid())
    )
  )
  with check (school_id = (select app.current_school_id()));
create policy tasks_delete on public.tasks for delete to authenticated
  using (
    school_id = (select app.current_school_id())
    and ((select app.is_school_admin()) or created_by = (select auth.uid()))
  );

-- ---------------------------------------------------------------------------
-- notifications: each user sees and updates only their own
-- ---------------------------------------------------------------------------
create policy notifications_select on public.notifications for select to authenticated
  using (school_id = (select app.current_school_id()) and user_id = (select auth.uid()));
create policy notifications_insert on public.notifications for insert to authenticated
  with check (school_id = (select app.current_school_id()) and (select app.is_staff()));
create policy notifications_update on public.notifications for update to authenticated
  using (school_id = (select app.current_school_id()) and user_id = (select auth.uid()))
  with check (school_id = (select app.current_school_id()) and user_id = (select auth.uid()));
create policy notifications_delete on public.notifications for delete to authenticated
  using (school_id = (select app.current_school_id()) and user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- activity_logs: append-only audit. Insert as yourself; admins read.
-- ---------------------------------------------------------------------------
create policy activity_logs_select on public.activity_logs for select to authenticated
  using (school_id = (select app.current_school_id()) and (select app.is_school_admin()));
create policy activity_logs_insert on public.activity_logs for insert to authenticated
  with check (school_id = (select app.current_school_id()) and actor_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- analytics_events: insert as yourself; principal reads their school's
-- ---------------------------------------------------------------------------
create policy analytics_events_select on public.analytics_events for select to authenticated
  using (
    school_id = (select app.current_school_id())
    and (select app.has_role(array['principal']::public.app_role[]))
  );
create policy analytics_events_insert on public.analytics_events for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (school_id is null or school_id = (select app.current_school_id()))
  );

-- ---------------------------------------------------------------------------
-- feedback: insert as yourself; read own or as admin
-- ---------------------------------------------------------------------------
create policy feedback_select on public.feedback for select to authenticated
  using (
    school_id = (select app.current_school_id())
    and ((select app.is_school_admin()) or user_id = (select auth.uid()))
  );
create policy feedback_insert on public.feedback for insert to authenticated
  with check (school_id = (select app.current_school_id()) and user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- updated_at triggers on every table that has the column
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  for t in
    select c.table_name from information_schema.columns c
    join information_schema.tables tb
      on tb.table_schema = c.table_schema and tb.table_name = c.table_name
    where c.table_schema = 'public' and c.column_name = 'updated_at'
      and tb.table_type = 'BASE TABLE'
  loop
    execute format(
      'create trigger set_updated_at before update on public.%I
         for each row execute function app.set_updated_at()', t);
  end loop;
end $$;

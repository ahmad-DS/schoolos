-- An admin could demote a principal (or another admin): the update policy only
-- checked the new role. Like delete, it must also check the role being changed.
alter policy memberships_update on public.school_memberships
  using (
    school_id = (select app.current_school_id())
    and (
      (select app.has_role(array['principal']::public.app_role[]))
      or ((select app.is_school_admin()) and role in ('teacher', 'parent'))
    )
  );

-- Parents linked to each student in the current teacher's sections.
create or replace function app.teacher_student_parents()
returns table (student_id uuid, parent_id uuid)
language sql stable security definer
set search_path = ''
as $$
  select sp.student_id, sp.parent_id from public.student_parents sp
  where sp.school_id = app.current_school_id()
    and sp.student_id in (select app.teacher_student_ids())
$$;

revoke execute on function app.teacher_student_parents() from public, anon;
grant execute on function app.teacher_student_parents() to authenticated, service_role;

-- A teacher could name their own student but address any parent in the school.
-- The parent must be linked to that student.
alter policy message_recipients_insert on public.message_recipients
  with check (
    school_id = (select app.current_school_id())
    and (
      (select app.is_school_admin())
      or (student_id, parent_id) in (select l.student_id, l.parent_id from app.teacher_student_parents() l)
    )
  );

-- Teachers may write attendance for today only, in the school's time zone.
-- Principal and admin are unchanged. See docs/adr/0013-attendance-register-saves.md.

create or replace function app.school_today()
returns date
language sql stable security definer
set search_path = ''
as $$
  select (now() at time zone s.timezone)::date
  from public.schools s
  where s.id = app.current_school_id()
$$;

-- Today's registers, for the record policies (a record has no date of its own).
create or replace function app.todays_register_ids()
returns setof uuid
language sql stable security definer
set search_path = ''
as $$
  select a.id from public.attendance a
  where a.school_id = app.current_school_id()
    and a.date = app.school_today()
$$;

revoke execute on function app.school_today(), app.todays_register_ids() from public, anon;
grant execute on function app.school_today(), app.todays_register_ids() to authenticated, service_role;

alter policy attendance_insert on public.attendance
  with check (
    school_id = (select app.current_school_id())
    and (
      (select app.is_school_admin())
      or (section_id in (select app.teacher_section_ids()) and date = (select app.school_today()))
    )
  );

-- "using" stops edits to past registers, "with check" stops moving today's to another date.
alter policy attendance_update on public.attendance
  using (
    school_id = (select app.current_school_id())
    and (
      (select app.is_school_admin())
      or (section_id in (select app.teacher_section_ids()) and date = (select app.school_today()))
    )
  )
  with check (
    school_id = (select app.current_school_id())
    and (
      (select app.is_school_admin())
      or (section_id in (select app.teacher_section_ids()) and date = (select app.school_today()))
    )
  );

alter policy attendance_records_insert on public.attendance_records
  with check (
    school_id = (select app.current_school_id())
    and (
      (select app.is_school_admin())
      or (section_id in (select app.teacher_section_ids()) and attendance_id in (select app.todays_register_ids()))
    )
  );

alter policy attendance_records_update on public.attendance_records
  using (
    school_id = (select app.current_school_id())
    and (
      (select app.is_school_admin())
      or (section_id in (select app.teacher_section_ids()) and attendance_id in (select app.todays_register_ids()))
    )
  )
  with check (
    school_id = (select app.current_school_id())
    and (
      (select app.is_school_admin())
      or (section_id in (select app.teacher_section_ids()) and attendance_id in (select app.todays_register_ids()))
    )
  );

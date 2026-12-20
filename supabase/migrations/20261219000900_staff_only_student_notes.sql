-- Office notes were a column on students, which parents can read for their own
-- children. RLS works on rows, not columns, so notes move to a staff-only table.

create table public.student_notes (
  id          uuid primary key default gen_random_uuid(),
  school_id   uuid not null references public.schools (id) on delete cascade,
  student_id  uuid not null,
  body        text not null check (length(trim(body)) > 0),
  created_by  uuid references public.users (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (school_id, id),
  unique (school_id, student_id),
  foreign key (school_id, student_id)
    references public.students (school_id, id) on delete cascade
);

alter table public.student_notes enable row level security;
revoke all on public.student_notes from anon;
grant select, insert, update, delete on public.student_notes to authenticated;
grant all on public.student_notes to service_role;

create policy student_notes_select on public.student_notes for select to authenticated
  using (
    school_id = (select app.current_school_id())
    and ((select app.is_school_admin()) or student_id in (select app.teacher_student_ids()))
  );
create policy student_notes_insert on public.student_notes for insert to authenticated
  with check (school_id = (select app.current_school_id()) and (select app.is_school_admin()));
create policy student_notes_update on public.student_notes for update to authenticated
  using (school_id = (select app.current_school_id()) and (select app.is_school_admin()))
  with check (school_id = (select app.current_school_id()));
create policy student_notes_delete on public.student_notes for delete to authenticated
  using (school_id = (select app.current_school_id()) and (select app.is_school_admin()));

create trigger set_updated_at before update on public.student_notes
  for each row execute function app.set_updated_at();

insert into public.student_notes (school_id, student_id, body)
select school_id, id, trim(notes) from public.students where trim(coalesce(notes, '')) <> '';

alter table public.students drop column notes;

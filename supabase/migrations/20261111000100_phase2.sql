-- Phase 2: inbound parent messages, student imports, search index, student
-- files bucket, and read functions for dashboard / directory / classes / search.
--
-- All functions are SECURITY INVOKER: they run as the caller, so every table
-- read inside them is filtered by RLS. They return raw metrics only; business
-- thresholds live in src/lib/domain and are passed in as parameters.

create extension if not exists pg_trgm with schema extensions;

-- ---------------------------------------------------------------------------
-- messages: direction (outbound from school / inbound from a parent)
-- ---------------------------------------------------------------------------
create type public.message_direction as enum ('outbound', 'inbound');

alter table public.messages
  add column direction public.message_direction not null default 'outbound',
  add column sender_parent_id uuid,
  add column student_id uuid,
  add column replied_at timestamptz,
  add constraint messages_sender_parent_fk foreign key (school_id, sender_parent_id)
    references public.parents (school_id, id) on delete set null (sender_parent_id),
  add constraint messages_student_fk foreign key (school_id, student_id)
    references public.students (school_id, id) on delete set null (student_id);

create index messages_unanswered_idx on public.messages (school_id)
  where direction = 'inbound' and replied_at is null;
create index messages_student_idx on public.messages (school_id, student_id);

drop policy messages_select on public.messages;
create policy messages_select on public.messages for select to authenticated
  using (
    school_id = (select app.current_school_id())
    and (
      (select app.is_staff())
      or sender_parent_id in (select app.my_parent_ids())
      or id in (
        select r.message_id from public.message_recipients r
        where r.parent_id in (select app.my_parent_ids())
      )
    )
  );

-- ---------------------------------------------------------------------------
-- Student imports (audit of each import run and its rejected rows)
-- ---------------------------------------------------------------------------
create table public.student_imports (
  id              uuid primary key default gen_random_uuid(),
  school_id       uuid not null references public.schools (id) on delete cascade,
  file_name       text not null,
  file_type       text not null check (file_type in ('csv', 'xlsx')),
  total_rows      int not null default 0,
  imported_count  int not null default 0,
  skipped_count   int not null default 0,
  error_count     int not null default 0,
  status          text not null default 'completed' check (status in ('completed', 'failed')),
  summary         jsonb not null default '{}'::jsonb,
  created_by      uuid references public.users (id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (school_id, id)
);
create index student_imports_school_idx on public.student_imports (school_id, created_at desc);

create table public.student_import_errors (
  id          uuid primary key default gen_random_uuid(),
  school_id   uuid not null references public.schools (id) on delete cascade,
  import_id   uuid not null,
  row_number  int not null,
  field       text,
  code        text not null,
  message     text not null,
  raw         jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (school_id, id),
  foreign key (school_id, import_id)
    references public.student_imports (school_id, id) on delete cascade
);
create index student_import_errors_import_idx on public.student_import_errors (school_id, import_id);

alter table public.student_imports enable row level security;
alter table public.student_import_errors enable row level security;
grant select, insert, update, delete on public.student_imports, public.student_import_errors to authenticated;
grant all on public.student_imports, public.student_import_errors to service_role;

create policy student_imports_select on public.student_imports for select to authenticated
  using (school_id = (select app.current_school_id()) and (select app.is_school_admin()));
create policy student_imports_insert on public.student_imports for insert to authenticated
  with check (school_id = (select app.current_school_id()) and (select app.is_school_admin()));
create policy student_imports_update on public.student_imports for update to authenticated
  using (school_id = (select app.current_school_id()) and (select app.is_school_admin()))
  with check (school_id = (select app.current_school_id()));
create policy student_import_errors_select on public.student_import_errors for select to authenticated
  using (school_id = (select app.current_school_id()) and (select app.is_school_admin()));
create policy student_import_errors_insert on public.student_import_errors for insert to authenticated
  with check (school_id = (select app.current_school_id()) and (select app.is_school_admin()));

create trigger set_updated_at before update on public.student_imports
  for each row execute function app.set_updated_at();
create trigger set_updated_at before update on public.student_import_errors
  for each row execute function app.set_updated_at();

-- ---------------------------------------------------------------------------
-- Search index (global search matches names with ILIKE / position)
-- ---------------------------------------------------------------------------
create index students_name_trgm_idx on public.students
  using gin ((lower(first_name || ' ' || last_name)) extensions.gin_trgm_ops);

-- ---------------------------------------------------------------------------
-- Storage: private bucket for student photos and documents.
-- Paths: {school_id}/students/{student_id}/{photo|documents}/{file}
--        {school_id}/demo/{file}   (shared demo placeholders from the seed)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('student-files', 'student-files', false, 5242880,
        array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do nothing;

create policy student_files_select on storage.objects for select to authenticated
  using (
    bucket_id = 'student-files'
    and (storage.foldername(name))[1] = (select app.current_school_id())::text
    and (
      (storage.foldername(name))[2] = 'demo'
      or (select app.is_school_admin())
      or (
        (storage.foldername(name))[2] = 'students'
        and (
          (storage.foldername(name))[3] in (select t::text from app.teacher_student_ids() t)
          or (storage.foldername(name))[3] in (select p::text from app.parent_student_ids() p)
        )
      )
    )
  );
create policy student_files_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'student-files'
    and (storage.foldername(name))[1] = (select app.current_school_id())::text
    and (storage.foldername(name))[2] = 'students'
    and (select app.is_school_admin())
  );
create policy student_files_update on storage.objects for update to authenticated
  using (
    bucket_id = 'student-files'
    and (storage.foldername(name))[1] = (select app.current_school_id())::text
    and (storage.foldername(name))[2] = 'students'
    and (select app.is_school_admin())
  );
create policy student_files_delete on storage.objects for delete to authenticated
  using (
    bucket_id = 'student-files'
    and (storage.foldername(name))[1] = (select app.current_school_id())::text
    and (storage.foldername(name))[2] = 'students'
    and (select app.is_school_admin())
  );

-- ---------------------------------------------------------------------------
-- student_metrics: per-student attendance and data-quality metrics over the
-- p_days window ending p_today. The completeness flags MUST match
-- PROFILE_ITEMS in src/lib/domain/profile-completeness.ts.
-- ---------------------------------------------------------------------------
create or replace function public.student_metrics(p_today date, p_days int default 30)
returns table (
  student_id uuid,
  marked_days int,
  present_days int,
  absent_days int,
  late_days int,
  leave_days int,
  attendance_rate numeric,
  absence_streak int,
  today_status public.attendance_status,
  has_photo boolean,
  has_dob boolean,
  has_gender boolean,
  has_address boolean,
  has_blood_group boolean,
  has_emergency_contact boolean,
  has_parent boolean,
  has_parent_phone boolean,
  has_parent_email boolean,
  docs_missing int,
  docs_pending int,
  profile_missing_count int
)
language sql stable security invoker
set search_path = ''
as $$
  with sc as (select app.current_school_id() as id),
  recs as (
    select r.student_id, a.date, r.status,
           row_number() over (partition by r.student_id order by a.date desc) as rn
    from public.attendance_records r
    join public.attendance a on a.id = r.attendance_id and a.school_id = r.school_id
    where r.school_id = (select id from sc)
      and a.date between p_today - (p_days - 1) and p_today
  ),
  att as (
    select student_id,
           count(*)::int as marked_days,
           (count(*) filter (where status = 'present'))::int as present_days,
           (count(*) filter (where status = 'absent'))::int as absent_days,
           (count(*) filter (where status = 'late'))::int as late_days,
           (count(*) filter (where status = 'leave'))::int as leave_days,
           coalesce(min(rn) filter (where status <> 'absent') - 1, count(*))::int as absence_streak,
           max(status::text) filter (where date = p_today) as today_status
    from recs
    group by student_id
  ),
  par as (
    select sp.student_id,
           bool_or(coalesce(p.phone, '') <> '') as has_parent_phone,
           bool_or(coalesce(p.email, '') <> '') as has_parent_email
    from public.student_parents sp
    join public.parents p on p.id = sp.parent_id and p.school_id = sp.school_id
    where sp.school_id = (select id from sc)
    group by sp.student_id
  ),
  docs as (
    select d.student_id,
           (count(*) filter (where d.status in ('missing', 'rejected')))::int as docs_missing,
           (count(*) filter (where d.status = 'submitted'))::int as docs_pending
    from public.student_documents d
    where d.school_id = (select id from sc)
    group by d.student_id
  ),
  base as (
    select s.id as student_id,
           coalesce(att.marked_days, 0) as marked_days,
           coalesce(att.present_days, 0) as present_days,
           coalesce(att.absent_days, 0) as absent_days,
           coalesce(att.late_days, 0) as late_days,
           coalesce(att.leave_days, 0) as leave_days,
           case when coalesce(att.marked_days, 0) - coalesce(att.leave_days, 0) > 0
                then round((att.present_days + att.late_days)::numeric
                           / (att.marked_days - att.leave_days) * 100, 1)
           end as attendance_rate,
           coalesce(att.absence_streak, 0) as absence_streak,
           att.today_status::public.attendance_status as today_status,
           coalesce(s.photo_path, '') <> '' as has_photo,
           s.date_of_birth is not null as has_dob,
           s.gender is not null as has_gender,
           coalesce(trim(s.address), '') <> '' as has_address,
           coalesce(s.blood_group, '') <> '' as has_blood_group,
           coalesce(s.emergency_contact_name, '') <> '' and coalesce(s.emergency_contact_phone, '') <> '' as has_emergency_contact,
           par.student_id is not null as has_parent,
           coalesce(par.has_parent_phone, false) as has_parent_phone,
           coalesce(par.has_parent_email, false) as has_parent_email,
           coalesce(docs.docs_missing, 0) as docs_missing,
           coalesce(docs.docs_pending, 0) as docs_pending
    from public.students s
    left join att on att.student_id = s.id
    left join par on par.student_id = s.id
    left join docs on docs.student_id = s.id
    where s.school_id = (select id from sc)
  )
  select b.*,
         ((not b.has_photo)::int + (not b.has_dob)::int + (not b.has_gender)::int
          + (not b.has_address)::int + (not b.has_blood_group)::int
          + (not b.has_emergency_contact)::int + (not b.has_parent)::int
          + (not b.has_parent_phone)::int + (not b.has_parent_email)::int
          + (b.docs_missing > 0)::int) as profile_missing_count
  from base b
$$;

-- ---------------------------------------------------------------------------
-- student_directory: one row per visible student with class, primary parent,
-- metrics and a lower-cased search_text for server-side search.
-- ---------------------------------------------------------------------------
create or replace function public.student_directory(p_today date)
returns table (
  id uuid,
  admission_no text,
  first_name text,
  last_name text,
  full_name text,
  gender public.gender,
  roll_no smallint,
  status public.student_status,
  photo_path text,
  section_id uuid,
  section_name text,
  class_id uuid,
  class_name text,
  grade_level smallint,
  class_order smallint,
  parent_name text,
  parent_phone text,
  attendance_rate numeric,
  absence_streak int,
  absent_days int,
  marked_days int,
  today_status public.attendance_status,
  docs_missing int,
  profile_missing_count int,
  search_text text
)
language sql stable security invoker
set search_path = ''
as $$
  select s.id, s.admission_no, s.first_name, s.last_name,
         trim(s.first_name || ' ' || s.last_name) as full_name,
         s.gender, s.roll_no, s.status, s.photo_path,
         sec.id, sec.name, c.id, c.name, c.grade_level, c.display_order,
         pp.full_name, pp.phone,
         m.attendance_rate, m.absence_streak, m.absent_days, m.marked_days, m.today_status,
         m.docs_missing, m.profile_missing_count,
         lower(concat_ws(' ',
           s.first_name, s.last_name, s.admission_no,
           'roll ' || s.roll_no, s.roll_no::text,
           c.name, c.name || sec.name, c.name || ' ' || sec.name, 'class ' || c.name,
           ph.phones
         )) as search_text
  from public.students s
  join public.student_metrics(p_today) m on m.student_id = s.id
  left join public.sections sec on sec.id = s.section_id and sec.school_id = s.school_id
  left join public.classes c on c.id = sec.class_id and c.school_id = sec.school_id
  left join lateral (
    select p.full_name, p.phone
    from public.student_parents sp
    join public.parents p on p.id = sp.parent_id and p.school_id = sp.school_id
    where sp.student_id = s.id
    order by sp.is_primary desc, sp.created_at
    limit 1
  ) pp on true
  left join lateral (
    select string_agg(regexp_replace(coalesce(p.phone, ''), '\D', '', 'g'), ' ') as phones
    from public.student_parents sp
    join public.parents p on p.id = sp.parent_id and p.school_id = sp.school_id
    where sp.student_id = s.id
  ) ph on true
  where s.school_id = app.current_school_id()
$$;

-- ---------------------------------------------------------------------------
-- section_overview: per section on p_date: class teacher, roster size and
-- attendance if a register was submitted.
-- ---------------------------------------------------------------------------
create or replace function public.section_overview(p_date date)
returns table (
  section_id uuid,
  class_id uuid,
  class_name text,
  grade_level smallint,
  class_order smallint,
  section_name text,
  room text,
  class_teacher_id uuid,
  class_teacher_name text,
  student_count int,
  submitted boolean,
  present int,
  absent int,
  late int,
  on_leave int,
  marked int,
  attendance_rate numeric
)
language sql stable security invoker
set search_path = ''
as $$
  select sec.id, c.id, c.name, c.grade_level, c.display_order, sec.name, sec.room,
         sec.class_teacher_id, st.full_name,
         coalesce(roster.n, 0)::int,
         a.id is not null,
         coalesce(ar.present, 0)::int, coalesce(ar.absent, 0)::int,
         coalesce(ar.late, 0)::int, coalesce(ar.on_leave, 0)::int, coalesce(ar.marked, 0)::int,
         case when coalesce(ar.marked, 0) - coalesce(ar.on_leave, 0) > 0
              then round((ar.present + ar.late)::numeric / (ar.marked - ar.on_leave) * 100, 1)
         end
  from public.sections sec
  join public.classes c on c.id = sec.class_id and c.school_id = sec.school_id
  left join public.staff st on st.id = sec.class_teacher_id and st.school_id = sec.school_id
  left join lateral (
    select count(*) as n from public.students s
    where s.section_id = sec.id and s.school_id = sec.school_id and s.status = 'active'
  ) roster on true
  left join public.attendance a
    on a.section_id = sec.id and a.school_id = sec.school_id and a.date = p_date and a.status = 'submitted'
  left join lateral (
    select count(*) as marked,
           count(*) filter (where r.status = 'present') as present,
           count(*) filter (where r.status = 'absent') as absent,
           count(*) filter (where r.status = 'late') as late,
           count(*) filter (where r.status = 'leave') as on_leave
    from public.attendance_records r
    where r.attendance_id = a.id and r.school_id = sec.school_id
  ) ar on true
  where sec.school_id = app.current_school_id()
$$;

-- ---------------------------------------------------------------------------
-- dashboard_summary: raw counts for the principal command center.
-- ---------------------------------------------------------------------------
create or replace function public.dashboard_summary(
  p_date date,
  p_streak_threshold int,
  p_low_rate numeric
)
returns jsonb
language sql stable security invoker
set search_path = ''
as $$
  with sc as (select app.current_school_id() as id),
  m as (select * from public.student_metrics(p_date)),
  active as (
    select s.id from public.students s
    where s.school_id = (select id from sc) and s.status = 'active'
  ),
  today as (
    select r.status from public.attendance_records r
    join public.attendance a on a.id = r.attendance_id and a.school_id = r.school_id
    where r.school_id = (select id from sc) and a.date = p_date and a.status = 'submitted'
  ),
  deliveries as (
    select mr.status from public.message_recipients mr
    join public.messages msg on msg.id = mr.message_id and msg.school_id = mr.school_id
    where mr.school_id = (select id from sc) and msg.direction = 'outbound'
      and msg.sent_at >= (p_date - 6)::timestamptz
  )
  select jsonb_build_object(
    'students_total', (select count(*) from active),
    'sections_total', (select count(*) from public.sections where school_id = (select id from sc)),
    'sections_submitted', (select count(*) from public.attendance
                           where school_id = (select id from sc) and date = p_date and status = 'submitted'),
    'marked_today', (select count(*) from today),
    'present_today', (select count(*) from today where status = 'present'),
    'late_today', (select count(*) from today where status = 'late'),
    'absent_today', (select count(*) from today where status = 'absent'),
    'leave_today', (select count(*) from today where status = 'leave'),
    'open_tasks', (select count(*) from public.tasks where school_id = (select id from sc)
                   and status in ('todo', 'in_progress')),
    'overdue_tasks', (select count(*) from public.tasks where school_id = (select id from sc)
                      and status in ('todo', 'in_progress') and due_on < p_date),
    'messages_sent_7d', (select count(*) from public.messages where school_id = (select id from sc)
                         and direction = 'outbound' and status = 'sent' and sent_at >= (p_date - 6)::timestamptz),
    'deliveries_total_7d', (select count(*) from deliveries where status <> 'pending'),
    'deliveries_ok_7d', (select count(*) from deliveries where status in ('delivered', 'read')),
    'deliveries_failed_7d', (select count(*) from deliveries where status = 'failed'),
    'unanswered_parent_messages', (select count(*) from public.messages where school_id = (select id from sc)
                                   and direction = 'inbound' and replied_at is null),
    'consecutive_absence_students', (select count(*) from m join active a on a.id = m.student_id
                                     where m.absence_streak >= p_streak_threshold),
    'low_attendance_students', (select count(*) from m join active a on a.id = m.student_id
                                where m.attendance_rate < p_low_rate),
    'complete_profiles', (select count(*) from m join active a on a.id = m.student_id
                          where m.profile_missing_count = 0),
    'incomplete_profiles', (select count(*) from m join active a on a.id = m.student_id
                            where m.profile_missing_count > 0),
    'missing_docs_students', (select count(*) from m join active a on a.id = m.student_id
                              where m.docs_missing > 0)
  )
$$;

-- ---------------------------------------------------------------------------
-- global_search: grouped, tenant- and role-scoped (RLS + explicit section
-- scope for teachers). Every whitespace-separated term must match.
-- ---------------------------------------------------------------------------
create or replace function public.global_search(p_q text, p_limit int default 5)
returns table (kind text, id uuid, title text, subtitle text, rank int)
language sql stable security invoker
set search_path = ''
as $$
  with terms as (
    select t from unnest(regexp_split_to_array(lower(trim(p_q)), '\s+')) t where t <> ''
  ),
  sc as (select app.current_school_id() as id),
  stu as (
    select s.id, trim(s.first_name || ' ' || s.last_name) as title,
           concat_ws(' · ', s.admission_no, nullif(c.name || sec.name, '')) as subtitle,
           lower(concat_ws(' ', s.first_name, s.last_name, s.admission_no, ph.phones)) as hay
    from public.students s
    left join public.sections sec on sec.id = s.section_id and sec.school_id = s.school_id
    left join public.classes c on c.id = sec.class_id and c.school_id = sec.school_id
    left join lateral (
      select string_agg(regexp_replace(coalesce(p.phone, ''), '\D', '', 'g'), ' ') as phones
      from public.student_parents sp
      join public.parents p on p.id = sp.parent_id and p.school_id = sp.school_id
      where sp.student_id = s.id
    ) ph on true
    where s.school_id = (select id from sc)
  ),
  stf as (
    select st.id, st.full_name as title, concat_ws(' · ', st.designation, st.employee_code) as subtitle,
           lower(concat_ws(' ', st.full_name, st.employee_code, regexp_replace(coalesce(st.phone, ''), '\D', '', 'g'))) as hay
    from public.staff st where st.school_id = (select id from sc)
  ),
  cls as (
    select sec.id,
           case when c.grade_level < 1 then c.name || ' ' || sec.name else 'Class ' || c.name || sec.name end as title,
           coalesce(t.full_name, 'No class teacher') as subtitle,
           lower(concat_ws(' ', c.name || sec.name, c.name || ' ' || sec.name, 'class ' || c.name || sec.name, 'class ' || c.name, t.full_name)) as hay,
           c.display_order, sec.name as sname
    from public.sections sec
    join public.classes c on c.id = sec.class_id and c.school_id = sec.school_id
    left join public.staff t on t.id = sec.class_teacher_id and t.school_id = sec.school_id
    where sec.school_id = (select id from sc)
      and (app.is_school_admin() or sec.id in (select app.teacher_section_ids()))
  ),
  tsk as (
    select tk.id, tk.title, concat_ws(' · ', tk.status::text, 'due ' || tk.due_on) as subtitle, lower(tk.title) as hay
    from public.tasks tk where tk.school_id = (select id from sc)
  )
  select * from (
    select 'student'::text, x.id, x.title, x.subtitle, 1 from stu x
    where not exists (select 1 from terms where position(terms.t in x.hay) = 0)
    order by x.title limit p_limit
  ) a
  union all
  select * from (
    select 'staff'::text, x.id, x.title, x.subtitle, 2 from stf x
    where not exists (select 1 from terms where position(terms.t in x.hay) = 0)
    order by x.title limit p_limit
  ) b
  union all
  select * from (
    select 'class'::text, x.id, x.title, x.subtitle, 3 from cls x
    where not exists (select 1 from terms where position(terms.t in x.hay) = 0)
    order by x.display_order, x.sname limit p_limit
  ) c
  union all
  select * from (
    select 'task'::text, x.id, x.title, x.subtitle, 4 from tsk x
    where not exists (select 1 from terms where position(terms.t in x.hay) = 0)
    order by x.title limit p_limit
  ) d
$$;

-- ---------------------------------------------------------------------------
-- import_students: writes an import run atomically (one transaction).
-- school_id and actor come from the session, never from the payload.
-- p_rows: [{admission_no, first_name, last_name, gender, date_of_birth,
--           section_id, roll_no, address, city, blood_group,
--           emergency_contact_name, emergency_contact_phone,
--           emergency_contact_relation,
--           parents: [{full_name, phone, email, relation, is_primary}]}]
-- p_errors: [{row_number, field, code, message, raw}]
-- ---------------------------------------------------------------------------
create or replace function public.import_students(
  p_file_name text,
  p_file_type text,
  p_total_rows int,
  p_rows jsonb,
  p_errors jsonb
)
returns jsonb
language plpgsql security invoker
set search_path = ''
as $$
declare
  v_school uuid := app.current_school_id();
  v_actor uuid := auth.uid();
  v_import uuid := gen_random_uuid();
  v_student uuid;
  v_parent uuid;
  r jsonb;
  p jsonb;
  n int := 0;
  n_err int := coalesce(jsonb_array_length(p_errors), 0);
begin
  if v_school is null or not app.is_school_admin() then
    raise exception 'Only school admins can import students' using errcode = '42501';
  end if;

  insert into public.student_imports (id, school_id, file_name, file_type, total_rows, error_count, skipped_count, created_by)
  values (v_import, v_school, p_file_name, p_file_type, p_total_rows, n_err, p_total_rows - jsonb_array_length(p_rows), v_actor);

  for r in select * from jsonb_array_elements(p_rows) loop
    insert into public.students (
      school_id, admission_no, first_name, last_name, gender, date_of_birth, section_id, roll_no,
      address, city, blood_group, emergency_contact_name, emergency_contact_phone,
      emergency_contact_relation, admission_date, status, created_by
    ) values (
      v_school, r ->> 'admission_no', r ->> 'first_name', coalesce(r ->> 'last_name', ''),
      (r ->> 'gender')::public.gender, (r ->> 'date_of_birth')::date, (r ->> 'section_id')::uuid,
      (r ->> 'roll_no')::smallint, r ->> 'address', r ->> 'city', r ->> 'blood_group',
      r ->> 'emergency_contact_name', r ->> 'emergency_contact_phone',
      r ->> 'emergency_contact_relation', current_date, 'active', v_actor
    ) returning id into v_student;

    for p in select * from jsonb_array_elements(coalesce(r -> 'parents', '[]'::jsonb)) loop
      insert into public.parents (school_id, full_name, phone, email, created_by)
      values (v_school, p ->> 'full_name', p ->> 'phone', p ->> 'email', v_actor)
      returning id into v_parent;
      insert into public.student_parents (school_id, student_id, parent_id, relation, is_primary, created_by)
      values (v_school, v_student, v_parent, (p ->> 'relation')::public.guardian_relation,
              coalesce((p ->> 'is_primary')::boolean, false), v_actor);
    end loop;
    n := n + 1;
  end loop;

  insert into public.student_import_errors (school_id, import_id, row_number, field, code, message, raw)
  select v_school, v_import, (e ->> 'row_number')::int, e ->> 'field', e ->> 'code', e ->> 'message',
         coalesce(e -> 'raw', '{}'::jsonb)
  from jsonb_array_elements(coalesce(p_errors, '[]'::jsonb)) e;

  update public.student_imports set imported_count = n where id = v_import;

  insert into public.activity_logs (school_id, actor_id, action, entity_type, entity_id, metadata)
  values (v_school, v_actor, 'student.imported', 'student_import', v_import,
          jsonb_build_object('count', n, 'file_name', p_file_name, 'skipped', p_total_rows - n));

  return jsonb_build_object('import_id', v_import, 'imported', n, 'skipped', p_total_rows - n);
end;
$$;

revoke execute on function public.student_metrics(date, int) from public, anon;
revoke execute on function public.student_directory(date) from public, anon;
revoke execute on function public.section_overview(date) from public, anon;
revoke execute on function public.dashboard_summary(date, int, numeric) from public, anon;
revoke execute on function public.global_search(text, int) from public, anon;
revoke execute on function public.import_students(text, text, int, jsonb, jsonb) from public, anon;
grant execute on function public.student_metrics(date, int) to authenticated;
grant execute on function public.student_directory(date) to authenticated;
grant execute on function public.section_overview(date) to authenticated;
grant execute on function public.dashboard_summary(date, int, numeric) to authenticated;
grant execute on function public.global_search(text, int) to authenticated;
grant execute on function public.import_students(text, text, int, jsonb, jsonb) to authenticated;

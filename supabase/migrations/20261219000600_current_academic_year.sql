-- Sections belong to a class, and a class to one academic year. Reads ignored the
-- year, so once a second one exists last year's "6A" would appear next to this
-- year's, and an import could pick either. Limit "today" views to the current year.

-- The school's current academic year, or its latest if none is marked current.
create or replace function app.current_academic_session_id()
returns uuid
language sql stable security definer
set search_path = ''
as $$
  select s.id from public.academic_sessions s
  where s.school_id = app.current_school_id()
  order by s.is_current desc, s.starts_on desc
  limit 1
$$;

revoke execute on function app.current_academic_session_id() from public, anon;
grant execute on function app.current_academic_session_id() to authenticated, service_role;

-- Only the academic year filter is new in the three functions below.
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
    and c.academic_session_id = (select app.current_academic_session_id())
$$;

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
  current_sections as (
    select sec.id from public.sections sec
    join public.classes c on c.id = sec.class_id and c.school_id = sec.school_id
    where sec.school_id = (select id from sc) and c.academic_session_id = (select app.current_academic_session_id())
  ),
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
    'sections_total', (select count(*) from current_sections),
    'sections_submitted', (select count(*) from public.attendance
                           where school_id = (select id from sc) and date = p_date and status = 'submitted'
                             and section_id in (select id from current_sections)),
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
      and c.academic_session_id = (select app.current_academic_session_id())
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

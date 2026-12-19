-- Phase 4: sending and replying to messages, and the attendance report.
-- The send functions are SECURITY DEFINER because they write notifications and
-- (for parents) messages that RLS otherwise forbids, so each checks the caller.

-- Teachers may only address parents about students in their own sections.
alter policy message_recipients_insert on public.message_recipients
  with check (
    school_id = (select app.current_school_id())
    and ((select app.is_school_admin()) or student_id in (select app.teacher_student_ids()))
  );

create or replace function public.send_message(p_audience text, p_target uuid, p_subject text, p_body text)
returns int
language plpgsql security definer
set search_path = ''
as $$
declare
  v_school uuid := app.current_school_id();
  v_message uuid := gen_random_uuid();
  v_count int;
begin
  if not coalesce(app.is_staff(), false) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_audience not in ('school', 'section', 'student') then
    raise exception 'unknown audience' using errcode = '22023';
  end if;
  if not app.is_school_admin() and not coalesce(
       (p_audience = 'section' and p_target in (select app.teacher_section_ids()))
    or (p_audience = 'student' and p_target in (select app.teacher_student_ids())), false) then
    raise exception 'outside your sections' using errcode = '42501';
  end if;
  if length(trim(coalesce(p_body, ''))) = 0 then
    raise exception 'empty message' using errcode = '22023';
  end if;

  insert into public.messages (id, school_id, channel, subject, body, audience, status, sent_at, created_by, student_id)
  values (
    v_message, v_school, 'in_app', nullif(trim(p_subject), ''), trim(p_body),
    jsonb_build_object('type', case p_audience when 'student' then 'students' else p_audience end,
                       'ids', case when p_target is null then '[]'::jsonb else jsonb_build_array(p_target) end),
    'sent', now(), auth.uid(),
    case when p_audience = 'student' then p_target end
  );

  -- Parents without an account can't read in-app messages: theirs stay pending.
  insert into public.message_recipients (school_id, message_id, parent_id, student_id, status, delivered_at)
  select v_school, v_message, p.id, s.id,
         case when p.user_id is null then 'pending' else 'delivered' end::public.delivery_status,
         case when p.user_id is not null then now() end
  from public.students s
  join public.student_parents sp on sp.student_id = s.id and sp.school_id = s.school_id
  join public.parents p on p.id = sp.parent_id and p.school_id = sp.school_id
  where s.school_id = v_school and s.status = 'active'
    and (p_audience = 'school'
      or (p_audience = 'section' and s.section_id = p_target)
      or (p_audience = 'student' and s.id = p_target));
  get diagnostics v_count = row_count;
  if v_count = 0 then
    raise exception 'no parents to send to' using errcode = 'P0002';
  end if;

  insert into public.notifications (school_id, user_id, type, title, body, link)
  select distinct v_school, p.user_id, 'message.received', coalesce(nullif(trim(p_subject), ''), 'New message'), left(trim(p_body), 200), '/communication'
  from public.message_recipients r
  join public.parents p on p.id = r.parent_id
  where r.message_id = v_message and p.user_id is not null;

  return v_count;
end;
$$;

create or replace function public.send_parent_message(p_student uuid, p_body text)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_school uuid := app.current_school_id();
  v_parent uuid;
  v_message uuid := gen_random_uuid();
begin
  select sp.parent_id into v_parent
  from public.student_parents sp
  where sp.school_id = v_school and sp.student_id = p_student and sp.parent_id in (select app.my_parent_ids())
  limit 1;
  if v_parent is null then
    raise exception 'not your child' using errcode = '42501';
  end if;
  if length(trim(coalesce(p_body, ''))) = 0 then
    raise exception 'empty message' using errcode = '22023';
  end if;

  insert into public.messages (id, school_id, direction, channel, body, audience, status, sent_at, sender_parent_id, student_id)
  values (v_message, v_school, 'inbound', 'in_app', trim(p_body), '{"type":"students"}'::jsonb, 'sent', now(), v_parent, p_student);

  -- The office and the class teacher.
  insert into public.notifications (school_id, user_id, type, title, body, link)
  select v_school, u.user_id, 'message.inbound', 'New message from a parent', left(trim(p_body), 200), '/communication?filter=unanswered'
  from (
    select m.user_id from public.school_memberships m
    where m.school_id = v_school and m.status = 'active' and m.role in ('principal', 'admin')
    union
    select st.user_id from public.students s
    join public.sections sec on sec.id = s.section_id
    join public.staff st on st.id = sec.class_teacher_id
    where s.id = p_student and st.user_id is not null
  ) u;

  return v_message;
end;
$$;

create or replace function public.reply_to_message(p_message uuid, p_body text)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_school uuid := app.current_school_id();
  v_original public.messages%rowtype;
  v_reply uuid := gen_random_uuid();
begin
  if not coalesce(app.is_staff(), false) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select * into v_original from public.messages
  where id = p_message and school_id = v_school and direction = 'inbound'
  for update;
  if not found then
    raise exception 'message not found' using errcode = 'P0002';
  end if;
  if not app.is_school_admin() and not coalesce(v_original.student_id in (select app.teacher_student_ids()), false) then
    raise exception 'outside your sections' using errcode = '42501';
  end if;
  if length(trim(coalesce(p_body, ''))) = 0 then
    raise exception 'empty message' using errcode = '22023';
  end if;

  insert into public.messages (id, school_id, channel, subject, body, audience, status, sent_at, created_by, student_id)
  values (v_reply, v_school, 'in_app', 'Reply from school', trim(p_body), '{"type":"students"}'::jsonb, 'sent', now(), auth.uid(), v_original.student_id);

  insert into public.message_recipients (school_id, message_id, parent_id, student_id, status, delivered_at)
  select v_school, v_reply, p.id, v_original.student_id,
         case when p.user_id is null then 'pending' else 'delivered' end::public.delivery_status,
         case when p.user_id is not null then now() end
  from public.parents p where p.id = v_original.sender_parent_id;

  update public.messages set replied_at = now() where id = p_message;

  insert into public.notifications (school_id, user_id, type, title, body, link)
  select v_school, p.user_id, 'message.reply', 'The school replied', left(trim(p_body), 200), '/communication'
  from public.parents p where p.id = v_original.sender_parent_id and p.user_id is not null;

  return v_reply;
end;
$$;

-- Per-student attendance over a date range, from submitted registers. Runs as the caller.
create or replace function public.attendance_report(p_from date, p_to date)
returns table (student_id uuid, admission_no text, full_name text, section_id uuid, marked int, present int, absent int, late int, on_leave int)
language sql stable security invoker
set search_path = ''
as $$
  select s.id, s.admission_no, trim(s.first_name || ' ' || coalesce(s.last_name, '')), r.section_id,
         count(*)::int,
         (count(*) filter (where r.status = 'present'))::int,
         (count(*) filter (where r.status = 'absent'))::int,
         (count(*) filter (where r.status = 'late'))::int,
         (count(*) filter (where r.status = 'leave'))::int
  from public.attendance_records r
  join public.attendance a on a.id = r.attendance_id and a.school_id = r.school_id
  join public.students s on s.id = r.student_id and s.school_id = r.school_id
  where a.status = 'submitted' and a.date between p_from and p_to
  group by s.id, s.admission_no, s.first_name, s.last_name, r.section_id
$$;

revoke execute on function public.send_message(text, uuid, text, text), public.send_parent_message(uuid, text),
  public.reply_to_message(uuid, text), public.attendance_report(date, date) from public, anon;
grant execute on function public.send_message(text, uuid, text, text), public.send_parent_message(uuid, text),
  public.reply_to_message(uuid, text), public.attendance_report(date, date) to authenticated, service_role;

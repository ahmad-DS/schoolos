-- docs_missing only counted existing student_documents rows, so a student with
-- no rows (every imported student) looked complete. Count the required documents
-- that are not on file instead. Only the docs part of student_metrics changes.

-- MUST match requiredDocuments() in src/lib/domain/profile-completeness.ts.
create or replace function app.required_documents(p_grade_level smallint)
returns setof public.document_type
language sql immutable
set search_path = ''
as $$
  select unnest(array['birth_certificate', 'aadhaar_card', 'address_proof', 'passport_photo']::public.document_type[])
  union all
  select 'transfer_certificate'::public.document_type where p_grade_level >= 2
$$;

revoke execute on function app.required_documents(smallint) from public, anon;
grant execute on function app.required_documents(smallint) to authenticated, service_role;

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
    select s.id as student_id,
           (count(*) filter (where d.status is null or d.status in ('missing', 'rejected')))::int as docs_missing,
           (count(*) filter (where d.status = 'submitted'))::int as docs_pending
    from public.students s
    left join public.sections sec on sec.id = s.section_id and sec.school_id = s.school_id
    left join public.classes c on c.id = sec.class_id and c.school_id = sec.school_id
    cross join lateral app.required_documents(c.grade_level) as req(document_type)
    left join public.student_documents d
      on d.student_id = s.id and d.school_id = s.school_id and d.document_type = req.document_type
    where s.school_id = (select id from sc)
    group by s.id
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

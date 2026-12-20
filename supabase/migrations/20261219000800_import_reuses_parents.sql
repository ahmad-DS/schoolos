-- The import created a parent for every row, so siblings got duplicate parents and
-- one login could not cover both children. Reuse the school's parent with the same
-- name and phone (or the same name and email when there is no phone). A shared phone
-- alone is not a match: fathers and mothers often give the same number.
-- Also dates admissions by the school's calendar day instead of UTC.

create index parents_email_idx on public.parents (school_id, lower(email));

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
      r ->> 'emergency_contact_relation', app.school_today(), 'active', v_actor
    ) returning id into v_student;

    for p in select * from jsonb_array_elements(coalesce(r -> 'parents', '[]'::jsonb)) loop
      v_parent := null;
      select pa.id into v_parent
      from public.parents pa
      where pa.school_id = v_school
        and lower(regexp_replace(trim(pa.full_name), '\s+', ' ', 'g')) = lower(regexp_replace(trim(p ->> 'full_name'), '\s+', ' ', 'g'))
        and case when p ->> 'phone' is not null then pa.phone = p ->> 'phone'
                 else lower(pa.email) = lower(p ->> 'email') end
      order by pa.user_id is null, pa.created_at
      limit 1;
      if v_parent is null then
        insert into public.parents (school_id, full_name, phone, email, created_by)
        values (v_school, p ->> 'full_name', p ->> 'phone', p ->> 'email', v_actor)
        returning id into v_parent;
      elsif p ->> 'email' is not null then
        update public.parents set email = p ->> 'email' where id = v_parent and email is null;
      end if;
      insert into public.student_parents (school_id, student_id, parent_id, relation, is_primary, created_by)
      values (v_school, v_student, v_parent, (p ->> 'relation')::public.guardian_relation,
              coalesce((p ->> 'is_primary')::boolean, false), v_actor)
      on conflict (student_id, parent_id) do nothing;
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

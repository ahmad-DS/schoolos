-- Academic structure and people: sessions, classes, staff, sections,
-- teaching assignments, students, parents, documents.
-- Every reference to a tenant row is a composite FK on (school_id, ...).

-- ---------------------------------------------------------------------------
-- academic_sessions
-- ---------------------------------------------------------------------------
create table public.academic_sessions (
  id          uuid primary key default gen_random_uuid(),
  school_id   uuid not null references public.schools (id) on delete cascade,
  name        text not null,                  -- e.g. "2026-27"
  starts_on   date not null,
  ends_on     date not null,
  is_current  boolean not null default false,
  created_by  uuid references public.users (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (school_id, id),
  unique (school_id, name),
  check (ends_on > starts_on)
);
create unique index academic_sessions_one_current_idx
  on public.academic_sessions (school_id) where is_current;

-- ---------------------------------------------------------------------------
-- classes (Nursery, LKG, UKG, 1..12)
-- ---------------------------------------------------------------------------
create table public.classes (
  id                   uuid primary key default gen_random_uuid(),
  school_id            uuid not null references public.schools (id) on delete cascade,
  academic_session_id  uuid not null,
  name                 text not null,          -- "Nursery", "LKG", "6"
  grade_level          smallint not null,      -- Nursery=-2, LKG=-1, UKG=0, 1..12
  display_order        smallint not null default 0,
  created_by           uuid references public.users (id) on delete set null,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  unique (school_id, id),
  unique (school_id, academic_session_id, name),
  foreign key (school_id, academic_session_id)
    references public.academic_sessions (school_id, id) on delete cascade
);
create index classes_session_idx on public.classes (school_id, academic_session_id);

-- ---------------------------------------------------------------------------
-- staff (teaching and non-teaching). user_id links to a login, if any.
-- ---------------------------------------------------------------------------
create table public.staff (
  id             uuid primary key default gen_random_uuid(),
  school_id      uuid not null references public.schools (id) on delete cascade,
  user_id        uuid references public.users (id) on delete set null,
  employee_code  text not null,
  full_name      text not null,
  email          text,
  phone          text,
  designation    text,
  staff_type     public.staff_type not null default 'teaching',
  status         public.employment_status not null default 'active',
  joined_on      date,
  created_by     uuid references public.users (id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (school_id, id),
  unique (school_id, employee_code)
);
create unique index staff_user_per_school_idx
  on public.staff (school_id, user_id) where user_id is not null;
create index staff_user_idx on public.staff (user_id);

-- ---------------------------------------------------------------------------
-- sections (6A, 6B ...). class_teacher_id -> staff
-- ---------------------------------------------------------------------------
create table public.sections (
  id                uuid primary key default gen_random_uuid(),
  school_id         uuid not null references public.schools (id) on delete cascade,
  class_id          uuid not null,
  name              text not null,             -- "A", "B"
  class_teacher_id  uuid,
  room              text,
  capacity          smallint check (capacity is null or capacity > 0),
  created_by        uuid references public.users (id) on delete set null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (school_id, id),
  unique (class_id, name),
  foreign key (school_id, class_id)
    references public.classes (school_id, id) on delete cascade,
  foreign key (school_id, class_teacher_id)
    references public.staff (school_id, id) on delete set null (class_teacher_id)
);
create index sections_class_idx on public.sections (school_id, class_id);
create index sections_class_teacher_idx on public.sections (class_teacher_id);

-- ---------------------------------------------------------------------------
-- staff_section_assignments (subject teaching)
-- ---------------------------------------------------------------------------
create table public.staff_section_assignments (
  id          uuid primary key default gen_random_uuid(),
  school_id   uuid not null references public.schools (id) on delete cascade,
  staff_id    uuid not null,
  section_id  uuid not null,
  subject     text not null default 'General',
  created_by  uuid references public.users (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (school_id, id),
  unique (staff_id, section_id, subject),
  foreign key (school_id, staff_id)
    references public.staff (school_id, id) on delete cascade,
  foreign key (school_id, section_id)
    references public.sections (school_id, id) on delete cascade
);
create index ssa_section_idx on public.staff_section_assignments (school_id, section_id);
create index ssa_staff_idx on public.staff_section_assignments (staff_id);

-- ---------------------------------------------------------------------------
-- students
-- ---------------------------------------------------------------------------
create table public.students (
  id                          uuid primary key default gen_random_uuid(),
  school_id                   uuid not null references public.schools (id) on delete cascade,
  admission_no                text not null,
  first_name                  text not null,
  last_name                   text not null default '',
  gender                      public.gender,
  date_of_birth               date,
  section_id                  uuid,
  roll_no                     smallint,
  status                      public.student_status not null default 'active',
  admission_date              date,
  photo_path                  text,
  blood_group                 text,
  address                     text,
  city                        text,
  emergency_contact_name      text,
  emergency_contact_phone     text,
  emergency_contact_relation  text,
  notes                       text,
  created_by                  uuid references public.users (id) on delete set null,
  created_at                  timestamptz not null default now(),
  updated_at                  timestamptz not null default now(),
  unique (school_id, id),
  unique (school_id, admission_no),
  foreign key (school_id, section_id)
    references public.sections (school_id, id) on delete set null (section_id)
);
create index students_section_idx on public.students (school_id, section_id);
create index students_name_idx on public.students (school_id, lower(first_name), lower(last_name));

-- ---------------------------------------------------------------------------
-- parents (guardians). user_id links to a parent login, if any.
-- ---------------------------------------------------------------------------
create table public.parents (
  id          uuid primary key default gen_random_uuid(),
  school_id   uuid not null references public.schools (id) on delete cascade,
  user_id     uuid references public.users (id) on delete set null,
  full_name   text not null,
  phone       text,
  email       text,
  occupation  text,
  created_by  uuid references public.users (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (school_id, id)
);
create unique index parents_user_per_school_idx
  on public.parents (school_id, user_id) where user_id is not null;
create index parents_phone_idx on public.parents (school_id, phone);
create index parents_user_idx on public.parents (user_id);

-- ---------------------------------------------------------------------------
-- student_parents (many-to-many)
-- ---------------------------------------------------------------------------
create table public.student_parents (
  id          uuid primary key default gen_random_uuid(),
  school_id   uuid not null references public.schools (id) on delete cascade,
  student_id  uuid not null,
  parent_id   uuid not null,
  relation    public.guardian_relation not null,
  is_primary  boolean not null default false,
  created_by  uuid references public.users (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (school_id, id),
  unique (student_id, parent_id),
  foreign key (school_id, student_id)
    references public.students (school_id, id) on delete cascade,
  foreign key (school_id, parent_id)
    references public.parents (school_id, id) on delete cascade
);
create index student_parents_parent_idx on public.student_parents (school_id, parent_id);
create index student_parents_student_idx on public.student_parents (school_id, student_id);

-- ---------------------------------------------------------------------------
-- student_documents
-- ---------------------------------------------------------------------------
create table public.student_documents (
  id             uuid primary key default gen_random_uuid(),
  school_id      uuid not null references public.schools (id) on delete cascade,
  student_id     uuid not null,
  document_type  public.document_type not null,
  status         public.document_status not null default 'missing',
  file_path      text,
  notes          text,
  verified_by    uuid references public.users (id) on delete set null,
  verified_at    timestamptz,
  created_by     uuid references public.users (id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (school_id, id),
  unique (student_id, document_type),
  foreign key (school_id, student_id)
    references public.students (school_id, id) on delete cascade
);
create index student_documents_student_idx on public.student_documents (school_id, student_id);

-- Communication (templates, messages, recipients), tasks and notifications.

create table public.message_templates (
  id          uuid primary key default gen_random_uuid(),
  school_id   uuid not null references public.schools (id) on delete cascade,
  name        text not null,
  category    text not null default 'general',   -- attendance, fees, event, general
  channel     public.message_channel not null default 'in_app',
  subject     text,
  body        text not null,
  variables   text[] not null default '{}',        -- e.g. {student_name, date}
  is_active   boolean not null default true,
  created_by  uuid references public.users (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (school_id, id),
  unique (school_id, name)
);

create table public.messages (
  id            uuid primary key default gen_random_uuid(),
  school_id     uuid not null references public.schools (id) on delete cascade,
  template_id   uuid,
  channel       public.message_channel not null default 'in_app',
  subject       text,
  body          text not null,
  audience      jsonb not null default '{}'::jsonb, -- {type: school|class|section|students, ids: []}
  status        public.message_status not null default 'draft',
  scheduled_at  timestamptz,
  sent_at       timestamptz,
  created_by    uuid references public.users (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (school_id, id),
  foreign key (school_id, template_id)
    references public.message_templates (school_id, id) on delete set null (template_id)
);
create index messages_school_created_idx on public.messages (school_id, created_at desc);

create table public.message_recipients (
  id            uuid primary key default gen_random_uuid(),
  school_id     uuid not null references public.schools (id) on delete cascade,
  message_id    uuid not null,
  parent_id     uuid,
  staff_id      uuid,
  student_id    uuid,                           -- context: which child it concerns
  destination   text,                           -- phone / email used
  status        public.delivery_status not null default 'pending',
  delivered_at  timestamptz,
  read_at       timestamptz,
  error         text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (school_id, id),
  check (parent_id is not null or staff_id is not null),
  foreign key (school_id, message_id)
    references public.messages (school_id, id) on delete cascade,
  foreign key (school_id, parent_id)
    references public.parents (school_id, id) on delete cascade,
  foreign key (school_id, staff_id)
    references public.staff (school_id, id) on delete cascade,
  foreign key (school_id, student_id)
    references public.students (school_id, id) on delete set null (student_id)
);
create index message_recipients_message_idx on public.message_recipients (school_id, message_id);
create index message_recipients_parent_idx on public.message_recipients (parent_id);

create table public.tasks (
  id                   uuid primary key default gen_random_uuid(),
  school_id            uuid not null references public.schools (id) on delete cascade,
  title                text not null check (length(trim(title)) > 0),
  description          text,
  status               public.task_status not null default 'todo',
  priority             public.task_priority not null default 'medium',
  due_on               date,
  assignee_id          uuid references public.users (id) on delete set null,
  related_entity_type  text,                    -- 'student', 'section', ...
  related_entity_id    uuid,
  completed_at         timestamptz,
  created_by           uuid references public.users (id) on delete set null,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  unique (school_id, id)
);
create index tasks_assignee_idx on public.tasks (school_id, assignee_id, status);

create table public.notifications (
  id          uuid primary key default gen_random_uuid(),
  school_id   uuid not null references public.schools (id) on delete cascade,
  user_id     uuid not null references public.users (id) on delete cascade,
  type        text not null,                    -- 'attendance.absent', 'task.assigned', ...
  title       text not null,
  body        text,
  link        text,
  read_at     timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (school_id, id)
);
create index notifications_user_idx on public.notifications (user_id, read_at, created_at desc);

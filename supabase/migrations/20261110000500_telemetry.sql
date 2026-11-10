-- Audit trail, product analytics and in-app feedback.

create table public.activity_logs (
  id           uuid primary key default gen_random_uuid(),
  school_id    uuid not null references public.schools (id) on delete cascade,
  actor_id     uuid references public.users (id) on delete set null,
  action       text not null,                  -- 'auth.login', 'student.updated'
  entity_type  text,
  entity_id    uuid,
  metadata     jsonb not null default '{}'::jsonb,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (school_id, id)
);
create index activity_logs_school_created_idx on public.activity_logs (school_id, created_at desc);
create index activity_logs_entity_idx on public.activity_logs (school_id, entity_type, entity_id);

create table public.analytics_events (
  id          uuid primary key default gen_random_uuid(),
  school_id   uuid references public.schools (id) on delete cascade, -- null before login
  user_id     uuid references public.users (id) on delete set null,
  event       text not null,                    -- 'login_succeeded'
  properties  jsonb not null default '{}'::jsonb,
  path        text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index analytics_events_school_event_idx on public.analytics_events (school_id, event, created_at desc);

create table public.feedback (
  id          uuid primary key default gen_random_uuid(),
  school_id   uuid not null references public.schools (id) on delete cascade,
  user_id     uuid references public.users (id) on delete set null,
  page        text,
  rating      smallint check (rating between 1 and 5),
  message     text not null,
  status      text not null default 'new',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (school_id, id)
);
create index feedback_school_idx on public.feedback (school_id, created_at desc);

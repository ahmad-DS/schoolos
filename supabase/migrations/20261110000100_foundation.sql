-- SchoolOS foundation: private helper schema, enums, updated_at trigger,
-- tenants (schools), global user profiles and school memberships.
-- See docs/adr/0002, 0003, 0004.

create extension if not exists pgcrypto with schema extensions;

-- Private schema for helpers. Not exposed through the Data API.
create schema if not exists app;
revoke all on schema app from public;
grant usage on schema app to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type public.app_role as enum ('principal', 'admin', 'teacher', 'parent');
create type public.membership_status as enum ('active', 'invited', 'suspended');
create type public.gender as enum ('male', 'female', 'other');
create type public.student_status as enum ('active', 'inactive', 'transferred', 'alumni');
create type public.staff_type as enum ('teaching', 'non_teaching', 'administrative');
create type public.employment_status as enum ('active', 'on_leave', 'exited');
create type public.guardian_relation as enum ('father', 'mother', 'guardian', 'other');
create type public.document_type as enum (
  'birth_certificate', 'aadhaar_card', 'transfer_certificate', 'report_card',
  'address_proof', 'medical_certificate', 'passport_photo'
);
create type public.document_status as enum ('missing', 'submitted', 'verified', 'rejected');
create type public.attendance_status as enum ('present', 'absent', 'late', 'leave');
create type public.register_status as enum ('draft', 'submitted');
create type public.message_channel as enum ('in_app', 'sms', 'whatsapp', 'email');
create type public.message_status as enum ('draft', 'scheduled', 'sending', 'sent', 'failed');
create type public.delivery_status as enum ('pending', 'sent', 'delivered', 'read', 'failed');
create type public.task_status as enum ('todo', 'in_progress', 'done', 'cancelled');
create type public.task_priority as enum ('low', 'medium', 'high', 'urgent');

-- ---------------------------------------------------------------------------
-- updated_at trigger (attached to every table in the last migration)
-- ---------------------------------------------------------------------------
create or replace function app.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- schools (tenant root)
-- ---------------------------------------------------------------------------
create table public.schools (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (length(trim(name)) > 0),
  slug        text not null unique check (slug ~ '^[a-z0-9-]+$'),
  board       text,                        -- CBSE / ICSE / State board
  address     text,
  city        text,
  state       text,
  pincode     text,
  phone       text,
  email       text,
  logo_path   text,
  timezone    text not null default 'Asia/Kolkata',
  settings    jsonb not null default '{}'::jsonb,
  is_demo     boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- users: global profile, 1:1 with auth.users
-- ---------------------------------------------------------------------------
create table public.users (
  id           uuid primary key references auth.users (id) on delete cascade,
  email        text,
  full_name    text not null default '',
  phone        text,
  avatar_path  text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index users_email_idx on public.users (lower(email));

create or replace function app.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.users (id, email, full_name, phone)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    new.raw_user_meta_data ->> 'phone'
  )
  on conflict (id) do update
    set email = excluded.email;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function app.handle_new_auth_user();

-- ---------------------------------------------------------------------------
-- school_memberships: which roles a user holds in which school
-- ---------------------------------------------------------------------------
create table public.school_memberships (
  id          uuid primary key default gen_random_uuid(),
  school_id   uuid not null references public.schools (id) on delete cascade,
  user_id     uuid not null references public.users (id) on delete cascade,
  role        public.app_role not null,
  status      public.membership_status not null default 'active',
  created_by  uuid references public.users (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (school_id, id),
  unique (school_id, user_id, role)
);
create index school_memberships_user_idx on public.school_memberships (user_id, status);

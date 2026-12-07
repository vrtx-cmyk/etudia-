-- ============================================================================
-- Etudia - Database Schema, RLS Policies, Triggers, Approval System & Cron
-- Safe to run on BOTH a fresh database and an existing Phase 1 database.
-- Run this script in the Supabase SQL Editor.
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Core Tables (Phase 1)
-- ----------------------------------------------------------------------------

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  first_name text not null default '',
  timezone text not null default 'Africa/Casablanca',
  email_reminders boolean not null default true,
  default_reminder_time text not null default '18:00'
    check (default_reminder_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  created_at timestamptz not null default now()
);

create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  color text not null default '#6B6B6B',
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  title text not null,
  due_date date not null,
  remind_at timestamptz,
  reminded_at timestamptz,
  done boolean not null default false,
  done_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.exams (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  exam_date date not null,
  chapters text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.revision_items (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  done boolean not null default false,
  position integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.exam_reminders_sent (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams(id) on delete cascade,
  days_before integer not null check (days_before in (7, 3, 1)),
  sent_at timestamptz not null default now(),
  constraint exam_reminders_sent_exam_days_unique unique (exam_id, days_before)
);

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 2. Phase 1.5 Migration: Approval Status, Plan Expiry, WhatsApp & Admin
-- ----------------------------------------------------------------------------

alter table public.profiles add column if not exists whatsapp text;
alter table public.profiles add column if not exists plan_expires_at timestamptz;
alter table public.profiles add column if not exists approved_at timestamptz;
alter table public.profiles add column if not exists admin_note text;
alter table public.profiles add column if not exists is_admin boolean not null default false;

do $$
begin
  if not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'profiles'
      and column_name = 'status'
  ) then
    alter table public.profiles add column status text;
    -- Approve all existing profiles so current users are not locked out.
    update public.profiles
      set status = 'approved',
          approved_at = coalesce(approved_at, now())
      where status is null;
    alter table public.profiles alter column status set default 'pending';
    alter table public.profiles alter column status set not null;
    alter table public.profiles
      add constraint profiles_status_check
      check (status in ('pending', 'approved', 'rejected', 'expired'));
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- 3. Indexes
-- ----------------------------------------------------------------------------

create index if not exists idx_profiles_status on public.profiles(status);
create index if not exists idx_subjects_user_id on public.subjects(user_id);
create index if not exists idx_tasks_user_due_date on public.tasks(user_id, due_date);
create index if not exists idx_tasks_pending_reminders
  on public.tasks(remind_at)
  where done = false and remind_at is not null and reminded_at is null;
create index if not exists idx_exams_user_date on public.exams(user_id, exam_date);
create index if not exists idx_revision_items_exam_pos on public.revision_items(exam_id, position);
create index if not exists idx_push_subscriptions_user_id on public.push_subscriptions(user_id);

-- ----------------------------------------------------------------------------
-- 4. Security Helper Functions & Profile Column Guard
-- ----------------------------------------------------------------------------

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and is_admin = true
  );
$$;

create or replace function public.is_approved_active()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and status = 'approved'
      and (plan_expires_at is null or plan_expires_at > now())
  );
$$;

create or replace function public.guard_profile_restricted_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Allow server-side / SQL editor / trigger operations without a user JWT, and allow admins.
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.status <> 'pending'
       or new.is_admin = true
       or new.plan_expires_at is not null
       or new.approved_at is not null
       or new.admin_note is not null then
      raise exception 'Permission denied: cannot set restricted profile fields'
        using errcode = '42501';
    end if;
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if new.status is distinct from old.status
       or new.is_admin is distinct from old.is_admin
       or new.plan_expires_at is distinct from old.plan_expires_at
       or new.approved_at is distinct from old.approved_at
       or new.admin_note is distinct from old.admin_note then
      raise exception 'Permission denied: cannot modify restricted profile fields'
        using errcode = '42501';
    end if;
    return new;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_guard_profile_restricted_columns on public.profiles;
create trigger trg_guard_profile_restricted_columns
  before insert or update on public.profiles
  for each row execute function public.guard_profile_restricted_columns();

-- ----------------------------------------------------------------------------
-- 5. Row Level Security (RLS)
-- ----------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.subjects enable row level security;
alter table public.tasks enable row level security;
alter table public.exams enable row level security;
alter table public.revision_items enable row level security;
alter table public.exam_reminders_sent enable row level security;
alter table public.push_subscriptions enable row level security;

-- profiles (own row or admin)
drop policy if exists "profiles_select_own" on public.profiles;
drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin"
  on public.profiles for select
  using (auth.uid() = id or public.is_admin());

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert
  with check (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
drop policy if exists "profiles_update_own_or_admin" on public.profiles;
create policy "profiles_update_own_or_admin"
  on public.profiles for update
  using (auth.uid() = id or public.is_admin())
  with check (auth.uid() = id or public.is_admin());

-- subjects (own rows + approved & active plan)
drop policy if exists "subjects_select_own" on public.subjects;
create policy "subjects_select_own"
  on public.subjects for select
  using (auth.uid() = user_id and public.is_approved_active());

drop policy if exists "subjects_insert_own" on public.subjects;
create policy "subjects_insert_own"
  on public.subjects for insert
  with check (auth.uid() = user_id and public.is_approved_active());

drop policy if exists "subjects_update_own" on public.subjects;
create policy "subjects_update_own"
  on public.subjects for update
  using (auth.uid() = user_id and public.is_approved_active())
  with check (auth.uid() = user_id and public.is_approved_active());

drop policy if exists "subjects_delete_own" on public.subjects;
create policy "subjects_delete_own"
  on public.subjects for delete
  using (auth.uid() = user_id and public.is_approved_active());

-- tasks (own rows + approved & active plan)
drop policy if exists "tasks_select_own" on public.tasks;
create policy "tasks_select_own"
  on public.tasks for select
  using (auth.uid() = user_id and public.is_approved_active());

drop policy if exists "tasks_insert_own" on public.tasks;
create policy "tasks_insert_own"
  on public.tasks for insert
  with check (auth.uid() = user_id and public.is_approved_active());

drop policy if exists "tasks_update_own" on public.tasks;
create policy "tasks_update_own"
  on public.tasks for update
  using (auth.uid() = user_id and public.is_approved_active())
  with check (auth.uid() = user_id and public.is_approved_active());

drop policy if exists "tasks_delete_own" on public.tasks;
create policy "tasks_delete_own"
  on public.tasks for delete
  using (auth.uid() = user_id and public.is_approved_active());

-- exams (own rows + approved & active plan)
drop policy if exists "exams_select_own" on public.exams;
create policy "exams_select_own"
  on public.exams for select
  using (auth.uid() = user_id and public.is_approved_active());

drop policy if exists "exams_insert_own" on public.exams;
create policy "exams_insert_own"
  on public.exams for insert
  with check (auth.uid() = user_id and public.is_approved_active());

drop policy if exists "exams_update_own" on public.exams;
create policy "exams_update_own"
  on public.exams for update
  using (auth.uid() = user_id and public.is_approved_active())
  with check (auth.uid() = user_id and public.is_approved_active());

drop policy if exists "exams_delete_own" on public.exams;
create policy "exams_delete_own"
  on public.exams for delete
  using (auth.uid() = user_id and public.is_approved_active());

-- revision_items (own rows + approved & active plan)
drop policy if exists "revision_items_select_own" on public.revision_items;
create policy "revision_items_select_own"
  on public.revision_items for select
  using (auth.uid() = user_id and public.is_approved_active());

drop policy if exists "revision_items_insert_own" on public.revision_items;
create policy "revision_items_insert_own"
  on public.revision_items for insert
  with check (auth.uid() = user_id and public.is_approved_active());

drop policy if exists "revision_items_update_own" on public.revision_items;
create policy "revision_items_update_own"
  on public.revision_items for update
  using (auth.uid() = user_id and public.is_approved_active())
  with check (auth.uid() = user_id and public.is_approved_active());

drop policy if exists "revision_items_delete_own" on public.revision_items;
create policy "revision_items_delete_own"
  on public.revision_items for delete
  using (auth.uid() = user_id and public.is_approved_active());

-- exam_reminders_sent (written by Edge Function via service_role; readable by exam owner)
drop policy if exists "exam_reminders_sent_select_own" on public.exam_reminders_sent;
create policy "exam_reminders_sent_select_own"
  on public.exam_reminders_sent for select
  using (
    exists (
      select 1
      from public.exams e
      where e.id = exam_id and e.user_id = auth.uid()
    )
  );

-- push_subscriptions (a user can only manage their own rows)
drop policy if exists "push_subscriptions_select_own" on public.push_subscriptions;
create policy "push_subscriptions_select_own"
  on public.push_subscriptions for select
  using (auth.uid() = user_id);

drop policy if exists "push_subscriptions_insert_own" on public.push_subscriptions;
create policy "push_subscriptions_insert_own"
  on public.push_subscriptions for insert
  with check (auth.uid() = user_id);

drop policy if exists "push_subscriptions_update_own" on public.push_subscriptions;
create policy "push_subscriptions_update_own"
  on public.push_subscriptions for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "push_subscriptions_delete_own" on public.push_subscriptions;
create policy "push_subscriptions_delete_own"
  on public.push_subscriptions for delete
  using (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 6. Admin RPCs (SECURITY DEFINER + explicit is_admin() check)
-- ----------------------------------------------------------------------------

drop function if exists public.admin_set_status(uuid, text, integer);
drop function if exists public.admin_set_status(uuid, text, integer, timestamptz);

create or replace function public.admin_set_status(
  target uuid,
  new_status text,
  months integer default null,
  expires_at timestamptz default null
)
returns public.profiles
language plpgsql
security definer
set search_path = public
as $$
declare
  v_updated public.profiles;
  v_expires_at timestamptz;
  v_approved_at timestamptz;
begin
  if not public.is_admin() then
    raise exception 'Forbidden: admin access required'
      using errcode = '42501';
  end if;

  if new_status not in ('pending', 'approved', 'rejected', 'expired') then
    raise exception 'Invalid status: %', new_status
      using errcode = '22023';
  end if;

  if new_status = 'approved' then
    v_approved_at := now();
    if expires_at is not null then
      if expires_at <= now() then
        raise exception 'expires_at must be in the future'
          using errcode = '22023';
      end if;
      v_expires_at := expires_at;
    elsif months is not null and months > 0 then
      v_expires_at := now() + make_interval(months => months);
    else
      raise exception 'months must be positive or expires_at must be provided when approving'
        using errcode = '22023';
    end if;
  else
    v_approved_at := null;
    v_expires_at := null;
  end if;

  update public.profiles
     set status = new_status,
         approved_at = case when new_status = 'approved' then v_approved_at else null end,
         plan_expires_at = v_expires_at
   where id = target
   returning * into v_updated;

  if v_updated.id is null then
    raise exception 'Profile not found: %', target
      using errcode = 'P0002';
  end if;

  return v_updated;
end;
$$;

revoke all on function public.admin_set_status(uuid, text, integer, timestamptz) from public;
grant execute on function public.admin_set_status(uuid, text, integer, timestamptz) to authenticated;

create or replace function public.admin_list_users()
returns table (
  id uuid,
  first_name text,
  email text,
  whatsapp text,
  status text,
  plan_expires_at timestamptz,
  approved_at timestamptz,
  admin_note text,
  is_admin boolean,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if not public.is_admin() then
    raise exception 'Forbidden: admin access required'
      using errcode = '42501';
  end if;

  return query
  select
    p.id,
    p.first_name,
    u.email::text,
    p.whatsapp,
    p.status,
    p.plan_expires_at,
    p.approved_at,
    p.admin_note,
    p.is_admin,
    p.created_at
  from public.profiles p
  join auth.users u on u.id = p.id
  order by p.created_at desc;
end;
$$;

revoke all on function public.admin_list_users() from public;
grant execute on function public.admin_list_users() to authenticated;

-- ----------------------------------------------------------------------------
-- 7. Signup Trigger: Create pending profile + seed default subjects per user
-- ----------------------------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_first_name text;
  v_whatsapp text;
begin
  v_first_name := coalesce(nullif(trim(new.raw_user_meta_data ->> 'first_name'), ''), 'Élève');
  v_whatsapp := nullif(trim(new.raw_user_meta_data ->> 'whatsapp'), '');

  insert into public.profiles (id, first_name, whatsapp, status)
  values (new.id, v_first_name, v_whatsapp, 'pending')
  on conflict (id) do nothing;

  insert into public.subjects (user_id, name, color, is_default)
  values
    (new.id, 'Maths', '#1F9D55', true),
    (new.id, 'Physique', '#2F7BE5', true),
    (new.id, 'Français', '#8B5CF6', true),
    (new.id, 'Anglais', '#F08A24', true),
    (new.id, 'SVT', '#1F9D55', true);

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 8. Scheduled Reminders Setup (pg_cron + pg_net + Vault)
-- Run these steps AFTER deploying the `send-reminders` Edge Function.
-- Replace <YOUR_PROJECT_REF> and <YOUR_SUPABASE_SERVICE_ROLE_KEY>.
-- ----------------------------------------------------------------------------

-- -- Step A: Enable required extensions (or enable them in Dashboard -> Database -> Extensions)
-- create extension if not exists pg_cron with schema extensions;
-- create extension if not exists pg_net with schema extensions;
--
-- -- Step B: Store the project URL and service role key in Supabase Vault
-- select vault.create_secret('https://<YOUR_PROJECT_REF>.supabase.co', 'lyoum_project_url');
-- select vault.create_secret('<YOUR_SUPABASE_SERVICE_ROLE_KEY>', 'lyoum_service_role_key');
--
-- -- Step C: Schedule send-reminders every 15 minutes
-- select cron.schedule(
--   'lyoum-send-reminders-every-15m',
--   '*/15 * * * *',
--   $$
--   select net.http_post(
--     url := (select decrypted_secret from vault.decrypted_secrets where name = 'lyoum_project_url') || '/functions/v1/send-reminders',
--     headers := jsonb_build_object(
--       'Content-Type', 'application/json',
--       'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'lyoum_service_role_key')
--     ),
--     body := '{}'::jsonb
--   );
--   $$
-- );
--
-- -- To inspect or unschedule later:
-- -- select * from cron.job;
-- -- select cron.unschedule('lyoum-send-reminders-every-15m');

-- TarixNoma — Supabase schema (Auth + Postgres with Row Level Security)
-- Run in the Supabase SQL editor of a new project. See README → "Real accounts with Supabase".

-- 1. Profiles: one row per auth user, created automatically in 'pending' state ----------
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  name        text not null default '',
  login       text not null default '',
  role        text not null default 'teacher' check (role in ('admin', 'teacher', 'user')),
  status      text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'blocked')),
  tier        text not null default 'free'    check (tier in ('free', 'pro')),
  created_at  timestamptz not null default now(),
  approved_at timestamptz
);

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, name, login, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'name', ''),
    coalesce(new.email, ''),
    -- self-registration may only request teacher/user; admins are promoted manually
    case when new.raw_user_meta_data ->> 'role' = 'user' then 'user' else 'teacher' end
  );
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- helpers (security definer so policies can call them without recursion)
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin' and status = 'approved');
$$;
create or replace function public.is_approved() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and status = 'approved');
$$;
create or replace function public.is_pro() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and tier = 'pro');
$$;

alter table public.profiles enable row level security;
drop policy if exists "read own profile"        on public.profiles;
drop policy if exists "admins read all"         on public.profiles;
drop policy if exists "admins manage profiles"  on public.profiles;
create policy "read own profile"       on public.profiles for select using (id = auth.uid());
create policy "admins read all"        on public.profiles for select using (public.is_admin());
create policy "admins manage profiles" on public.profiles for update using (public.is_admin()) with check (public.is_admin());
-- (no insert policy: rows come from the trigger; no self-update, so users cannot approve themselves)

-- 2. App settings (paid mode switch) ------------------------------------------------------
create table if not exists public.app_settings (
  id         int primary key default 1 check (id = 1),
  paid_mode  boolean not null default false,
  updated_at timestamptz not null default now()
);
insert into public.app_settings (id) values (1) on conflict do nothing;
alter table public.app_settings enable row level security;
drop policy if exists "approved read settings" on public.app_settings;
drop policy if exists "admins write settings"  on public.app_settings;
create policy "approved read settings" on public.app_settings for select using (public.is_approved());
create policy "admins write settings"  on public.app_settings for update using (public.is_admin()) with check (public.is_admin());

-- 3. Materials: the curriculum database (one JSON document per material) ----------------
create table if not exists public.materials (
  id         text primary key,
  grade      int  not null check (grade between 5 and 11),
  type       text not null check (type in ('lesson', 'slides', 'video', 'quiz', 'game')),
  tier       text not null default 'free' check (tier in ('free', 'pro')),
  data       jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.materials enable row level security;
drop policy if exists "approved users read materials" on public.materials;
drop policy if exists "admins write materials"        on public.materials;
-- free materials for every approved user; PRO ones only for PRO users while paid mode is on
create policy "approved users read materials" on public.materials for select using (
  public.is_approved() and (
    tier = 'free' or public.is_admin() or public.is_pro()
    or not (select paid_mode from public.app_settings where id = 1)
  )
);
create policy "admins write materials" on public.materials for all using (public.is_admin()) with check (public.is_admin());

-- 4. First administrator: after signing up through the app, promote yourself once:
--   update public.profiles set role = 'admin', status = 'approved', tier = 'pro', approved_at = now()
--   where login = 'you@example.com';

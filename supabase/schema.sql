-- TarixNoma — Supabase schema (Auth + Postgres with Row Level Security)
-- This is exactly what is applied to the live project. To set up a NEW project, run this whole
-- file in the Supabase SQL editor, then follow README → "Supabase (cloud mode)".
-- Idempotent: safe to run again.

create extension if not exists pgcrypto with schema extensions;

-- 1. Profiles: one row per auth user, created automatically in 'pending' state -----------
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
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, name, login, role)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'name', ''), 120),
    left(coalesce(nullif(new.raw_user_meta_data ->> 'login', ''), new.email, ''), 160),
    -- self-registration may only request teacher/user; admin comes only from claim_admin()
    case when new.raw_user_meta_data ->> 'role' = 'user' then 'user' else 'teacher' end
  );
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- helpers (security definer so policies can call them without recursion)
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin' and status = 'approved');
$$;
create or replace function public.is_approved() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and status = 'approved');
$$;
create or replace function public.is_pro() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and tier = 'pro' and status = 'approved');
$$;
-- public: lets the login screen decide between "create admin" and "sign in"
create or replace function public.admin_exists() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where role = 'admin' and status = 'approved');
$$;

-- never leave the platform without an approved admin; ids are immutable
create or replace function public.protect_last_admin() returns trigger
language plpgsql security definer set search_path = '' as $$
declare others int;
begin
  if old.role = 'admin' and old.status = 'approved'
     and (tg_op = 'DELETE' or new.role <> 'admin' or new.status <> 'approved') then
    select count(*) into others from public.profiles
      where role = 'admin' and status = 'approved' and id <> old.id;
    if others = 0 then raise exception 'last_admin'; end if;
  end if;
  if tg_op = 'UPDATE' then
    if new.id <> old.id then raise exception 'immutable_id'; end if;
    if new.status = 'approved' and old.status <> 'approved' and new.approved_at is null then new.approved_at := now(); end if;
    return new;
  end if;
  return old;
end $$;
drop trigger if exists profiles_protect on public.profiles;
create trigger profiles_protect before update or delete on public.profiles
  for each row execute function public.protect_last_admin();

alter table public.profiles enable row level security;
drop policy if exists "read own profile"        on public.profiles;
drop policy if exists "admins read all"         on public.profiles;
drop policy if exists "admins manage profiles"  on public.profiles;
create policy "read own profile"       on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "admins read all"        on public.profiles for select to authenticated using ((select public.is_admin()));
create policy "admins manage profiles" on public.profiles for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
-- no insert/delete policy: rows come from the trigger, deletion goes through admin_delete_user();
-- no self-update, so users cannot approve or upgrade themselves

-- 2. App settings (paid mode switch) -----------------------------------------------------
create table if not exists public.app_settings (
  id         int primary key default 1 check (id = 1),
  paid_mode  boolean not null default false,
  updated_at timestamptz not null default now()
);
insert into public.app_settings (id) values (1) on conflict do nothing;
alter table public.app_settings enable row level security;
drop policy if exists "approved read settings" on public.app_settings;
drop policy if exists "admins write settings"  on public.app_settings;
create policy "approved read settings" on public.app_settings for select to authenticated using ((select public.is_approved()));
create policy "admins write settings"  on public.app_settings for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- 3. Materials: the curriculum (one JSON document per material) --------------------------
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
drop policy if exists "admins insert materials"       on public.materials;
drop policy if exists "admins update materials"       on public.materials;
drop policy if exists "admins delete materials"       on public.materials;
-- free materials for every approved user; PRO ones only for PRO users while paid mode is on
create policy "approved users read materials" on public.materials for select to authenticated using (
  (select public.is_approved()) and (
    tier = 'free' or (select public.is_admin()) or (select public.is_pro())
    or not (select paid_mode from public.app_settings where id = 1)
  )
);
create policy "admins insert materials" on public.materials for insert to authenticated with check ((select public.is_admin()));
create policy "admins update materials" on public.materials for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admins delete materials" on public.materials for delete to authenticated using ((select public.is_admin()));

-- 4. First administrator: one-time setup code ---------------------------------------------
-- Only the SHA-256 hash of the code is stored, in a schema the API cannot reach.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table if not exists private.setup_codes (
  code_hash  text primary key,
  created_at timestamptz not null default now()
);

create or replace function public.claim_admin(code text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare h text := encode(extensions.digest(coalesce(code, ''), 'sha256'), 'hex');
begin
  if auth.uid() is null then return false; end if;
  if exists (select 1 from public.profiles where role = 'admin' and status = 'approved') then return false; end if;
  if not exists (select 1 from private.setup_codes where code_hash = h) then return false; end if;
  update public.profiles set role = 'admin', status = 'approved', tier = 'pro', approved_at = now() where id = auth.uid();
  delete from private.setup_codes where code_hash is not null;  -- all codes are single-use
  return true;
end $$;

-- To (re)issue a setup code, pick a secret like TN-XXXX-XXXX-XXXX and run:
--   insert into private.setup_codes (code_hash)
--   values (encode(extensions.digest('TN-XXXX-XXXX-XXXX', 'sha256'), 'hex'));
-- The first person who signs up on the site with that code becomes the administrator.

-- 5. Admin-only account operations ---------------------------------------------------------
create or replace function public.admin_set_password(target uuid, new_password text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if length(coalesce(new_password, '')) < 8 then raise exception 'weak'; end if;
  update auth.users set encrypted_password = extensions.crypt(new_password, extensions.gen_salt('bf')), updated_at = now()
    where id = target;
end $$;

create or replace function public.admin_delete_user(target uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if target = auth.uid() then raise exception 'self'; end if;
  delete from public.profiles where id = target;  -- fires last-admin protection
  delete from auth.users where id = target;
end $$;

-- 6. Function privileges ----------------------------------------------------------------------
revoke execute on function public.handle_new_user()    from public, anon, authenticated;
revoke execute on function public.protect_last_admin() from public, anon, authenticated;
revoke execute on function public.claim_admin(text), public.admin_set_password(uuid, text),
  public.admin_delete_user(uuid), public.is_admin(), public.is_approved(), public.is_pro() from public, anon;
grant  execute on function public.claim_admin(text), public.admin_set_password(uuid, text),
  public.admin_delete_user(uuid), public.is_admin(), public.is_approved(), public.is_pro() to authenticated;
grant  execute on function public.admin_exists() to anon, authenticated;

-- 7. Uploaded material files (Storage) ------------------------------------------------------------
-- Private bucket; files live under "<material id>/<file>". Reading a file is allowed exactly when the
-- user may read that material row (approval + PRO / paid-mode rules come from the materials RLS);
-- admins always. Only admins upload, replace or delete. The app uses short-lived signed URLs.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('materials', 'materials', false, 52428800, array[
  'video/mp4', 'video/webm', 'video/quicktime',
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.ms-powerpoint',
  'application/json', 'text/csv',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/msword'
])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "materials files read" on storage.objects;
drop policy if exists "materials files insert" on storage.objects;
drop policy if exists "materials files update" on storage.objects;
drop policy if exists "materials files delete" on storage.objects;
create policy "materials files read" on storage.objects for select to authenticated using (
  bucket_id = 'materials' and (
    (select public.is_admin())
    or exists (select 1 from public.materials m where m.id = (storage.foldername(name))[1])
  )
);
create policy "materials files insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'materials' and (select public.is_admin()));
create policy "materials files update" on storage.objects for update to authenticated
  using (bucket_id = 'materials' and (select public.is_admin())) with check (bucket_id = 'materials' and (select public.is_admin()));
create policy "materials files delete" on storage.objects for delete to authenticated
  using (bucket_id = 'materials' and (select public.is_admin()));

-- 8. Managed topic lists ("Mavzular ro'yxati") ------------------------------------------------------
-- One row per topic of a grade + textbook; `data` holds { title, description } with uz / kaa / ru typed
-- separately. Materials link to a topic by data.topicId. The first admin login seeds the curriculum topics.
create table if not exists public.topics (
  id         text primary key,
  grade      int  not null check (grade between 5 and 11),
  book       text not null check (book in ('general', 'uzbekistan', 'world', 'karakalpakstan')),
  position   int  not null default 0,
  data       jsonb not null,
  updated_at timestamptz not null default now()
);
create index if not exists topics_grade_book_idx on public.topics (grade, book, position);
alter table public.topics enable row level security;
drop policy if exists "approved read topics" on public.topics;
drop policy if exists "admins insert topics" on public.topics;
drop policy if exists "admins update topics" on public.topics;
drop policy if exists "admins delete topics" on public.topics;
create policy "approved read topics" on public.topics for select to authenticated using ((select public.is_approved()));
create policy "admins insert topics" on public.topics for insert to authenticated with check ((select public.is_admin()));
create policy "admins update topics" on public.topics for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admins delete topics" on public.topics for delete to authenticated using ((select public.is_admin()));

-- 9. PDF textbook library ("Darsliklar") ----------------------------------------------------------
-- One row per book of a grade + textbook + language (each language has its own list). Files up to
-- 300 MB are stored in the private "books" bucket as 40 MB parts (under the per-object limit of the
-- Free plan); readers fetch byte ranges through signed URLs. Approved users read, admins write.
-- Cover pictures live in the same bucket as "<book id>/cover-<time>.jpg" (resized to 1000 px in the browser).
create table if not exists public.books (
  id         text primary key,
  grade      int  not null check (grade between 5 and 11),
  book       text not null check (book in ('general', 'uzbekistan', 'world', 'karakalpakstan')),
  lang       text not null check (lang in ('kaa', 'uz', 'ru')),
  position   int  not null default 0,
  data       jsonb not null,
  updated_at timestamptz not null default now()
);
create index if not exists books_grade_book_lang_idx on public.books (grade, book, lang, position);
alter table public.books enable row level security;
drop policy if exists "approved read books" on public.books;
drop policy if exists "admins insert books" on public.books;
drop policy if exists "admins update books" on public.books;
drop policy if exists "admins delete books" on public.books;
create policy "approved read books" on public.books for select to authenticated using ((select public.is_approved()));
create policy "admins insert books" on public.books for insert to authenticated with check ((select public.is_admin()));
create policy "admins update books" on public.books for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admins delete books" on public.books for delete to authenticated using ((select public.is_admin()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('books', 'books', false, 52428800, array['application/pdf', 'application/octet-stream', 'image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists "books files read" on storage.objects;
drop policy if exists "books files insert" on storage.objects;
drop policy if exists "books files update" on storage.objects;
drop policy if exists "books files delete" on storage.objects;
create policy "books files read" on storage.objects for select to authenticated using (bucket_id = 'books' and (select public.is_approved()));
create policy "books files insert" on storage.objects for insert to authenticated with check (bucket_id = 'books' and (select public.is_admin()));
create policy "books files update" on storage.objects for update to authenticated
  using (bucket_id = 'books' and (select public.is_admin())) with check (bucket_id = 'books' and (select public.is_admin()));
create policy "books files delete" on storage.objects for delete to authenticated using (bucket_id = 'books' and (select public.is_admin()));

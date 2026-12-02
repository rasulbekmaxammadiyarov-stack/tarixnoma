-- 12. Own profile: avatar + phone by the user; e-mail / login / password only by the administrator ---------
-- Run after schema.sql, security.sql and telegram.sql.
--  * Users change only their phone and avatar, through update_my_profile() (there is still no self-update
--    policy on profiles, so role, status, tier, name and login cannot be touched).
--  * auth.users e-mail and password: a trigger refuses every change that does not come from the admin
--    functions below, so Supabase Auth's own "update user" API cannot be used to change them either.
--  * Change requests (e-mail/login, password) wait in account_requests until an administrator decides.

alter table public.profiles add column if not exists phone text
  check (phone is null or phone ~ '^\+998[0-9]{9}$');
alter table public.profiles add column if not exists avatar_path text
  check (avatar_path is null or avatar_path ~ '^[0-9a-f-]{36}/[A-Za-z0-9._-]{1,80}$');

-- self-service: phone and avatar of the caller only
create or replace function public.update_my_profile(p_phone text, p_avatar_path text) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'forbidden'; end if;
  if coalesce(p_phone, '') <> '' and p_phone !~ '^\+998[0-9]{9}$' then raise exception 'phone'; end if;
  if coalesce(p_avatar_path, '') <> '' and split_part(p_avatar_path, '/', 1) <> uid::text then raise exception 'avatar'; end if;
  update public.profiles set phone = nullif(p_phone, ''), avatar_path = nullif(p_avatar_path, '') where id = uid;
end $$;

-- e-mail / password of auth.users change only inside the admin functions (they set this flag)
create or replace function public.guard_auth_user_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (new.email is distinct from old.email or new.encrypted_password is distinct from old.encrypted_password)
     and coalesce(current_setting('tarixnoma.auth_change', true), '') <> 'on' then
    raise exception 'protected: e-mail and password are changed by an administrator';
  end if;
  return new;
end $$;
drop trigger if exists auth_users_guard on auth.users;
create trigger auth_users_guard before update on auth.users for each row execute function public.guard_auth_user_change();

create or replace function public.admin_set_password(target uuid, new_password text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if length(coalesce(new_password, '')) < 8 then raise exception 'weak'; end if;
  perform set_config('tarixnoma.auth_change', 'on', true);
  update auth.users set encrypted_password = extensions.crypt(new_password, extensions.gen_salt('bf', 10)), updated_at = now()
    where id = target;
  perform set_config('tarixnoma.auth_change', '', true);
end $$;

create or replace function public.admin_set_email(target uuid, new_email text) returns void
language plpgsql security definer set search_path = '' as $$
declare e text := lower(trim(coalesce(new_email, '')));
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(e) > 200 then raise exception 'email'; end if;
  if exists (select 1 from auth.users where lower(email) = e and id <> target) then raise exception 'exists'; end if;
  perform set_config('tarixnoma.auth_change', 'on', true);
  update auth.users set email = e, updated_at = now() where id = target;
  update auth.identities set identity_data = identity_data || jsonb_build_object('email', e), updated_at = now()
    where user_id = target and provider = 'email';
  perform set_config('tarixnoma.auth_change', '', true);
  update public.profiles set login = e where id = target;
end $$;

-- requests to change e-mail/login or password (decided by an administrator)
create table if not exists public.account_requests (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  kind        text not null check (kind in ('email', 'password')),
  new_value   text check (new_value is null or length(new_value) <= 200),
  note        text not null default '' check (length(note) <= 300),
  status      text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at  timestamptz not null default now(),
  resolved_at timestamptz
);
create index if not exists account_requests_user_idx on public.account_requests (user_id, created_at desc);
alter table public.account_requests enable row level security;
drop policy if exists "own requests read" on public.account_requests;
drop policy if exists "admins read requests" on public.account_requests;
create policy "own requests read" on public.account_requests for select to authenticated using (user_id = (select auth.uid()));
create policy "admins read requests" on public.account_requests for select to authenticated using ((select public.is_admin()));

create or replace function public.request_account_change(p_kind text, p_value text, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); v text := lower(trim(coalesce(p_value, '')));
begin
  if uid is null or not public.is_approved() then raise exception 'forbidden'; end if;
  if p_kind not in ('email', 'password') then raise exception 'kind'; end if;
  if p_kind = 'email' and (v !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(v) > 200) then raise exception 'email'; end if;
  if (select count(*) from public.account_requests where user_id = uid and status = 'pending') >= 3 then raise exception 'too_many'; end if;
  insert into public.account_requests (user_id, kind, new_value, note)
  values (uid, p_kind, case when p_kind = 'email' then v end, left(coalesce(p_note, ''), 300));
end $$;

create or replace function public.admin_resolve_request(p_id bigint, p_approve boolean, p_temp_password text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.account_requests;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  select * into r from public.account_requests where id = p_id for update;
  if r.id is null or r.status <> 'pending' then raise exception 'not_pending'; end if;
  if p_approve then
    if r.kind = 'email' then perform public.admin_set_email(r.user_id, r.new_value);
    else perform public.admin_set_password(r.user_id, p_temp_password);
    end if;
  end if;
  update public.account_requests set status = case when p_approve then 'approved' else 'rejected' end, resolved_at = now() where id = p_id;
end $$;

revoke execute on function public.update_my_profile(text, text), public.admin_set_email(uuid, text), public.request_account_change(text, text, text),
  public.admin_resolve_request(bigint, boolean, text), public.guard_auth_user_change() from public, anon;
grant execute on function public.update_my_profile(text, text), public.admin_set_email(uuid, text), public.request_account_change(text, text, text),
  public.admin_resolve_request(bigint, boolean, text) to authenticated;
revoke execute on function public.guard_auth_user_change() from authenticated;

-- avatars: private bucket, "<user id>/avatar-<time>.jpg"; a user writes only in their own folder
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists "avatars read" on storage.objects;
drop policy if exists "avatars insert" on storage.objects;
drop policy if exists "avatars update" on storage.objects;
drop policy if exists "avatars delete" on storage.objects;
create policy "avatars read" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_admin())));
create policy "avatars insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatars update" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatars delete" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_admin())));

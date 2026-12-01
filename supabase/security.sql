-- 10. Security: one active device per account, device-switch limits, audit log --------------------
-- Run after schema.sql. Every non-admin account has at most ONE active sign-in. The active one is the
-- Supabase auth session whose id (JWT claim "session_id") is stored in public.user_sessions; data reads
-- (materials, topics, books, files) go through public.has_access(), so a replaced device gets no data even
-- if its page keeps running. Admins are exempt (several devices, no limits).

alter table public.app_settings add column if not exists max_switches_day  int not null default 6  check (max_switches_day  between 1 and 100);
alter table public.app_settings add column if not exists max_switches_hour int not null default 3  check (max_switches_hour between 1 and 100);
alter table public.app_settings add column if not exists idle_minutes      int not null default 40 check (idle_minutes      between 5 and 240);

create table if not exists public.user_sessions (
  user_id      uuid primary key references public.profiles (id) on delete cascade,
  auth_session uuid,                       -- null = signed out / ended by an admin
  device       text not null default '' check (length(device) <= 160),
  fingerprint  text not null default '' check (length(fingerprint) <= 80),
  started_at   timestamptz not null default now(),
  last_seen    timestamptz not null default now()
);
alter table public.user_sessions enable row level security;
alter table public.user_sessions replica identity full;
drop policy if exists "own session read"     on public.user_sessions;
drop policy if exists "admins read sessions" on public.user_sessions;
create policy "own session read"     on public.user_sessions for select to authenticated using (user_id = (select auth.uid()));
create policy "admins read sessions" on public.user_sessions for select to authenticated using ((select public.is_admin()));
-- no write policies: rows change only through the functions below

create table if not exists public.security_events (
  id         bigint generated always as identity primary key,
  user_id    uuid references public.profiles (id) on delete cascade,
  kind       text not null check (kind in ('login', 'takeover', 'switch', 'limit', 'logout', 'admin_reset', 'devtools', 'capture_key', 'print', 'idle', 'forced_out')),
  device     text not null default '' check (length(device) <= 160),
  detail     text not null default '' check (length(detail) <= 300),
  created_at timestamptz not null default now()
);
create index if not exists security_events_time_idx on public.security_events (created_at desc);
create index if not exists security_events_user_idx on public.security_events (user_id, created_at desc);
alter table public.security_events enable row level security;
drop policy if exists "admins read events" on public.security_events;
create policy "admins read events" on public.security_events for select to authenticated using ((select public.is_admin()));

-- auth session of the current request (null for service calls)
create or replace function public.request_session() returns uuid
language sql stable set search_path = '' as $$
  select nullif(auth.jwt() ->> 'session_id', '')::uuid
$$;

-- approved AND (admin OR this request comes from the account's active device)
create or replace function public.has_access() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.status = 'approved'
      and (p.role = 'admin' or exists (
        select 1 from public.user_sessions s where s.user_id = p.id and s.auth_session = public.request_session()))
  )
$$;

-- Called right after signing in: makes this device the active one (the previous one is signed out).
create or replace function public.claim_session(p_device text, p_fingerprint text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  sid uuid := public.request_session();
  prof public.profiles;
  cur public.user_sessions;
  lim_day int; lim_hour int; n_day int; n_hour int; since timestamptz; k text; oldest timestamptz;
begin
  if uid is null or sid is null then return jsonb_build_object('ok', false, 'reason', 'nosession'); end if;
  select * into prof from public.profiles where id = uid;
  if prof.id is null or prof.status <> 'approved' then return jsonb_build_object('ok', false, 'reason', 'denied'); end if;
  p_device := left(coalesce(p_device, ''), 160); p_fingerprint := left(coalesce(p_fingerprint, ''), 80);
  select * into cur from public.user_sessions where user_id = uid for update;

  if cur.user_id is not null and cur.auth_session = sid then
    update public.user_sessions set last_seen = now() where user_id = uid;
    return jsonb_build_object('ok', true, 'kind', 'same');
  end if;

  if prof.role <> 'admin' and cur.user_id is not null and cur.fingerprint <> p_fingerprint then
    -- a different device: limited per hour and per day (counted since the last admin reset)
    select max_switches_day, max_switches_hour into lim_day, lim_hour from public.app_settings where id = 1;
    select coalesce(max(created_at), '-infinity') into since from public.security_events where user_id = uid and kind = 'admin_reset';
    select count(*) filter (where created_at > now() - interval '24 hours'), count(*) filter (where created_at > now() - interval '1 hour'),
           min(created_at) filter (where created_at > now() - interval '24 hours')
      into n_day, n_hour, oldest
      from public.security_events where user_id = uid and kind in ('takeover', 'switch') and created_at > since;
    if n_hour >= coalesce(lim_hour, 3) or n_day >= coalesce(lim_day, 6) then
      insert into public.security_events (user_id, kind, device, detail) values (uid, 'limit', p_device, 'active: ' || cur.device);
      return jsonb_build_object('ok', false, 'reason', 'limit', 'perHour', n_hour >= coalesce(lim_hour, 3), 'limit', case when n_hour >= coalesce(lim_hour, 3) then lim_hour else lim_day end);
    end if;
    k := case when cur.auth_session is not null then 'takeover' else 'switch' end;
  else
    k := 'login';  -- first sign-in, or the same device again (not counted against the limit)
  end if;

  -- the previous device can no longer refresh its sign-in
  if prof.role <> 'admin' and cur.auth_session is not null then delete from auth.sessions where id = cur.auth_session; end if;

  insert into public.user_sessions (user_id, auth_session, device, fingerprint, started_at, last_seen)
  values (uid, sid, p_device, p_fingerprint, now(), now())
  on conflict (user_id) do update set auth_session = excluded.auth_session, device = excluded.device,
    fingerprint = excluded.fingerprint, started_at = now(), last_seen = now();
  insert into public.security_events (user_id, kind, device, detail)
  values (uid, k, p_device, case when k in ('takeover', 'switch') then left('previous: ' || coalesce(cur.device, ''), 300) else '' end);
  return jsonb_build_object('ok', true, 'kind', k);
end $$;

-- Heartbeat / check: is this device still the active one?
create or replace function public.touch_session() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); sid uuid := public.request_session(); cur public.user_sessions; adm boolean;
begin
  if uid is null then return jsonb_build_object('ok', false, 'reason', 'nosession'); end if;
  select exists (select 1 from public.profiles where id = uid and role = 'admin' and status = 'approved') into adm;
  select * into cur from public.user_sessions where user_id = uid;
  if cur.user_id is null then return jsonb_build_object('ok', adm, 'reason', 'none'); end if;
  if cur.auth_session = sid then
    update public.user_sessions set last_seen = now() where user_id = uid;
    return jsonb_build_object('ok', true);
  end if;
  if adm then return jsonb_build_object('ok', true); end if;
  return jsonb_build_object('ok', false, 'reason', case when cur.auth_session is null then 'reset' else 'replaced' end, 'device', cur.device);
end $$;

-- Normal sign-out: the account has no active device (the device stays remembered for the switch limit).
create or replace function public.release_session() returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); sid uuid := public.request_session();
begin
  update public.user_sessions set auth_session = null where user_id = uid and auth_session = sid;
  if found then insert into public.security_events (user_id, kind) values (uid, 'logout'); end if;
end $$;

-- Client-side guard reports (devtools, blocked capture keys, print, idle sign-out). At most 10 a minute.
create or replace function public.log_security_event(p_kind text, p_detail text default '') returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); dev text;
begin
  if uid is null or p_kind not in ('devtools', 'capture_key', 'print', 'idle', 'forced_out') then return; end if;
  if (select count(*) from public.security_events where user_id = uid and created_at > now() - interval '1 minute') >= 10 then return; end if;
  -- a signed-out device is no longer the stored one: it names itself in the detail
  if p_kind <> 'forced_out' then select device into dev from public.user_sessions where user_id = uid; end if;
  insert into public.security_events (user_id, kind, device, detail) values (uid, p_kind, coalesce(dev, ''), left(coalesce(p_detail, ''), 300));
end $$;

-- Admin: end a user's sign-in everywhere now (and restart their device-switch count).
create or replace function public.admin_reset_session(target uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  update public.user_sessions set auth_session = null where user_id = target;
  delete from auth.sessions where user_id = target;
  insert into public.security_events (user_id, kind, detail) values (target, 'admin_reset', 'by ' || auth.uid()::text);
end $$;

revoke execute on function public.has_access(), public.claim_session(text, text), public.touch_session(), public.release_session(),
  public.log_security_event(text, text), public.admin_reset_session(uuid), public.request_session() from public, anon;
grant execute on function public.has_access(), public.claim_session(text, text), public.touch_session(), public.release_session(),
  public.log_security_event(text, text), public.admin_reset_session(uuid), public.request_session() to authenticated;

-- data reads require the active device (admins always)
drop policy if exists "approved users read materials" on public.materials;
create policy "approved users read materials" on public.materials for select to authenticated using (
  (select public.has_access()) and (
    tier = 'free' or (select public.is_admin()) or (select public.is_pro())
    or not (select paid_mode from public.app_settings where id = 1)
  )
);
drop policy if exists "approved read topics" on public.topics;
create policy "approved read topics" on public.topics for select to authenticated using ((select public.has_access()));
drop policy if exists "approved read books" on public.books;
create policy "approved read books" on public.books for select to authenticated using ((select public.has_access()));
drop policy if exists "books files read" on storage.objects;
create policy "books files read" on storage.objects for select to authenticated using (bucket_id = 'books' and (select public.has_access()));
-- (materials files follow the materials policy above)

-- live "you were signed out" on the replaced device
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'user_sessions') then
    alter publication supabase_realtime add table public.user_sessions;
  end if;
end $$;

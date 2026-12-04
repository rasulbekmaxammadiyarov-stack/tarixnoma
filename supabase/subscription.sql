-- 13. Pro subscription: 30-day free trial, manual card payment with a receipt, admin approval -------------
-- Run after schema.sql, security.sql, telegram.sql and profile.sql.
--
--  * approving an account (admin panel or Telegram) starts the free trial: pro_expires_at = now() + trial_days
--  * Pro = approved and (admin, or tier 'pro' = lifetime Pro given by an admin, or pro_expires_at in the future);
--    the time is checked on every request, so an expired trial closes at once (pg_cron only tidies the label)
--  * every material is PRO unless an admin marks it free (a sample); RLS hides PRO rows (and, through the
--    materials files policy, their files) from users without Pro while paid mode is on. material_catalog()
--    gives those users only the names of the locked materials, so the cards can show a lock
--  * payments: the receipt goes to the private "receipts" bucket under "<user id>/"; submit_payment() takes the
--    amount from subscription_settings (never from the browser) and allows one pending request per user;
--    admin_resolve_payment() adds the plan's months to the current expiry (or to now) and marks it active

-- 13.1 profile columns -------------------------------------------------------------------------------------------
alter table public.profiles
  add column if not exists trial_started_at   timestamptz,
  add column if not exists pro_expires_at     timestamptz,
  add column if not exists subscription_status text not null default 'none';
alter table public.profiles drop constraint if exists profiles_subscription_status_check;
alter table public.profiles add constraint profiles_subscription_status_check
  check (subscription_status in ('none', 'trial', 'active', 'expired'));

-- 13.2 prices and the card (one row; the app's src/config/subscriptionConfig.ts holds the same defaults) ---------
create table if not exists public.subscription_settings (
  id           int primary key default 1 check (id = 1),
  card_number  text not null default '8600XXXXXXXXXXXX' check (char_length(card_number) <= 32),
  card_holder  text not null default 'Rasulbek Maxammadiyarov' check (char_length(card_holder) <= 80),
  trial_days   int  not null default 30 check (trial_days between 0 and 365),
  base_monthly int  not null default 30000 check (base_monthly > 0),
  plans        jsonb not null default '[{"months":3,"amount":75000,"discount":15},{"months":6,"amount":135000,"discount":25},{"months":12,"amount":215000,"discount":40}]',
  updated_at   timestamptz not null default now()
);
insert into public.subscription_settings (id) values (1) on conflict do nothing;
alter table public.subscription_settings enable row level security;
drop policy if exists "approved read subscription settings" on public.subscription_settings;
drop policy if exists "admins write subscription settings"  on public.subscription_settings;
create policy "approved read subscription settings" on public.subscription_settings for select to authenticated
  using ((select public.is_approved()));
create policy "admins write subscription settings" on public.subscription_settings for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- price of a plan (null when there is no such plan)
create or replace function public.plan_amount(p_months int) returns int
language sql stable security definer set search_path = '' as $$
  select (p->>'amount')::int from public.subscription_settings s, jsonb_array_elements(s.plans) p
  where s.id = 1 and (p->>'months')::int = p_months limit 1;
$$;

-- 13.3 who has Pro ----------------------------------------------------------------------------------------------
create or replace function public.is_pro() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles
    where id = auth.uid() and status = 'approved'
      and (role = 'admin' or tier = 'pro' or pro_expires_at > now()));
$$;

-- 13.4 approval starts the free trial (once per account) ---------------------------------------------------------
create or replace function public.start_trial() returns trigger
language plpgsql security definer set search_path = '' as $$
declare days int;
begin
  if new.status = 'approved' and old.status is distinct from 'approved'
     and new.trial_started_at is null and new.role <> 'admin' then
    select trial_days into days from public.subscription_settings where id = 1;
    new.trial_started_at := now();
    new.pro_expires_at := greatest(coalesce(new.pro_expires_at, now()), now() + make_interval(days => coalesce(days, 30)));
    if new.subscription_status <> 'active' then new.subscription_status := 'trial'; end if;
  end if;
  return new;
end $$;
revoke execute on function public.start_trial() from public, anon, authenticated;
drop trigger if exists profiles_start_trial on public.profiles;
create trigger profiles_start_trial before update on public.profiles
  for each row execute function public.start_trial();

-- 13.5 materials: PRO by default; locked cards for users without Pro ---------------------------------------------
alter table public.materials alter column tier set default 'pro';

create or replace function public.material_catalog() returns table (meta jsonb)
language sql stable security definer set search_path = '' as $$
  select jsonb_strip_nulls(jsonb_build_object(
      'id', m.id, 'grade', m.grade, 'type', m.type, 'tier', 'pro', 'locked', true,
      'track', m.data->'track', 'topicId', m.data->'topicId', 'title', m.data->'title',
      'description', m.data->'description', 'era', m.data->'era', 'game', m.data->'game',
      'lang', m.data->'lang', 'builtin', m.data->'builtin', 'durationMin', m.data->'durationMin'))
  from public.materials m
  where m.tier = 'pro' and public.has_access() and not public.is_pro()
    and (select paid_mode from public.app_settings where id = 1);
$$;
revoke execute on function public.material_catalog() from public, anon;
grant execute on function public.material_catalog() to authenticated;

-- 13.6 payment requests --------------------------------------------------------------------------------------------
create table if not exists public.payment_requests (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles (id) on delete cascade,
  plan_months   int  not null check (plan_months in (3, 6, 12)),
  amount        int  not null check (amount > 0),
  receipt_path  text not null,
  receipt_name  text check (char_length(receipt_name) <= 200),
  receipt_mime  text check (receipt_mime in ('image/jpeg', 'image/png', 'image/webp', 'application/pdf')),
  receipt_size  int  check (receipt_size between 1 and 10485760),
  note          text check (char_length(note) <= 500),
  status        text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reject_reason text check (char_length(reject_reason) <= 500),
  expires_before timestamptz,
  expires_after  timestamptz,
  created_at    timestamptz not null default now(),
  resolved_at   timestamptz,
  resolved_by   uuid,
  telegram_notified_at timestamptz
);
create unique index if not exists payment_requests_one_pending on public.payment_requests (user_id) where status = 'pending';
create index if not exists payment_requests_status_idx on public.payment_requests (status, created_at desc);
create index if not exists payment_requests_user_idx on public.payment_requests (user_id, created_at desc);
alter table public.payment_requests enable row level security;
drop policy if exists "read own payments"   on public.payment_requests;
drop policy if exists "admins read payments" on public.payment_requests;
create policy "read own payments"    on public.payment_requests for select to authenticated using (user_id = (select auth.uid()));
create policy "admins read payments" on public.payment_requests for select to authenticated using ((select public.is_admin()));
-- no insert / update / delete policies: only the two functions below write

create or replace function public.submit_payment(p_months int, p_path text, p_name text, p_mime text, p_size int, p_note text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); amt int; new_id uuid;
begin
  if uid is null or not public.is_approved() then raise exception 'forbidden'; end if;
  amt := public.plan_amount(p_months);
  if amt is null then raise exception 'plan'; end if;
  if p_path is null or split_part(p_path, '/', 1) <> uid::text then raise exception 'receipt'; end if;
  if not exists (select 1 from storage.objects o where o.bucket_id = 'receipts' and o.name = p_path) then raise exception 'receipt'; end if;
  if exists (select 1 from public.payment_requests where user_id = uid and status = 'pending') then raise exception 'pending_exists'; end if;
  insert into public.payment_requests (user_id, plan_months, amount, receipt_path, receipt_name, receipt_mime, receipt_size, note)
  values (uid, p_months, amt, p_path, left(p_name, 200), p_mime, p_size, nullif(left(trim(coalesce(p_note, '')), 500), ''))
  returning id into new_id;
  return new_id;
end $$;

create or replace function public.admin_resolve_payment(p_id uuid, p_approve boolean, p_reason text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.payment_requests; before_exp timestamptz; after_exp timestamptz;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  select * into r from public.payment_requests where id = p_id for update;
  if not found then raise exception 'not_found'; end if;
  if r.status <> 'pending' then raise exception 'not_pending'; end if;
  if p_approve then
    select pro_expires_at into before_exp from public.profiles where id = r.user_id for update;
    after_exp := greatest(coalesce(before_exp, now()), now()) + make_interval(months => r.plan_months);
    update public.profiles set pro_expires_at = after_exp, subscription_status = 'active' where id = r.user_id;
    update public.payment_requests set status = 'approved', expires_before = before_exp, expires_after = after_exp,
      resolved_at = now(), resolved_by = auth.uid() where id = p_id;
  else
    update public.payment_requests set status = 'rejected', reject_reason = nullif(left(trim(coalesce(p_reason, '')), 500), ''),
      resolved_at = now(), resolved_by = auth.uid() where id = p_id;
  end if;
  return jsonb_build_object('status', case when p_approve then 'approved' else 'rejected' end, 'expires', after_exp);
end $$;

revoke execute on function public.plan_amount(int), public.submit_payment(int, text, text, text, int, text),
  public.admin_resolve_payment(uuid, boolean, text) from public, anon;
grant execute on function public.plan_amount(int), public.submit_payment(int, text, text, text, int, text),
  public.admin_resolve_payment(uuid, boolean, text) to authenticated;

-- 13.7 receipt files (private) ---------------------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('receipts', 'receipts', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "receipts insert" on storage.objects;
drop policy if exists "receipts read"   on storage.objects;
drop policy if exists "receipts delete" on storage.objects;
create policy "receipts insert" on storage.objects for insert to authenticated with check (
  bucket_id = 'receipts' and (storage.foldername(name))[1] = (select auth.uid())::text and (select public.is_approved()));
create policy "receipts read" on storage.objects for select to authenticated using (
  bucket_id = 'receipts' and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_admin())));
-- a picked file that was never sent may be removed by its owner; a sent receipt only by an admin
create policy "receipts delete" on storage.objects for delete to authenticated using (
  bucket_id = 'receipts' and ((select public.is_admin()) or ((storage.foldername(name))[1] = (select auth.uid())::text
    and not exists (select 1 from public.payment_requests p where p.receipt_path = name))));

-- 13.8 Telegram: a new receipt is announced to the admin chat (same Edge Function as sign-ups) -------------------
create or replace function public.notify_new_payment() returns trigger
language plpgsql security definer set search_path = '' as $$
declare url text;
begin
  select value into url from private.integration_settings where key = 'telegram_function_url';
  if url is not null and url <> '' then
    begin
      perform net.http_post(url := url, body := jsonb_build_object('type', 'payment', 'id', new.id),
        headers := jsonb_build_object('Content-Type', 'application/json'), timeout_milliseconds := 8000);
    exception when others then null;
    end;
  end if;
  return new;
end $$;
revoke execute on function public.notify_new_payment() from public, anon, authenticated;
drop trigger if exists payment_requests_notify on public.payment_requests;
create trigger payment_requests_notify after insert on public.payment_requests
  for each row execute function public.notify_new_payment();

-- 13.9 the label follows the clock (access itself is checked by time on every request) ---------------------------
create extension if not exists pg_cron;
create or replace function public.expire_subscriptions() returns void
language sql security definer set search_path = '' as $$
  update public.profiles set subscription_status = 'expired'
  where subscription_status in ('trial', 'active') and pro_expires_at < now();
$$;
revoke execute on function public.expire_subscriptions() from public, anon, authenticated;
select cron.unschedule(jobid) from cron.job where jobname = 'tarixnoma-expire-subscriptions';
select cron.schedule('tarixnoma-expire-subscriptions', '7 * * * *', 'select public.expire_subscriptions()');

-- 13.10 one-time move to the subscription model (guarded by a marker, so re-running changes nothing) -------------
do $$
begin
  if not exists (select 1 from private.integration_settings where key = 'subscription_migrated') then
    -- every material becomes PRO (an admin can then mark single materials free as samples)
    update public.materials set tier = 'pro', data = data || '{"tier":"pro"}'::jsonb where tier = 'free';
    -- approved non-admin accounts start their free trial now (a hand-set tier 'pro' becomes the trial)
    update public.profiles set tier = 'free', trial_started_at = now(),
      pro_expires_at = now() + make_interval(days => (select trial_days from public.subscription_settings where id = 1)),
      subscription_status = 'trial'
      where status = 'approved' and role <> 'admin' and trial_started_at is null;
    insert into private.integration_settings (key, value) values ('subscription_migrated', now()::text);
  end if;
end $$;

-- 11. Telegram: announce new sign-ups to the admin (run after schema.sql and security.sql) ---------------
-- A new pending profile makes the database call the Edge Function "telegram-notify" (supabase/functions/
-- telegram-notify) through pg_net. The call is asynchronous and never blocks or fails a sign-up — also while
-- the bot is not configured yet. Bot settings are Edge Function secrets (see README → Telegram).

create extension if not exists pg_net with schema extensions;

alter table public.profiles add column if not exists telegram_notified_at timestamptz;  -- announced once

create table if not exists private.integration_settings (key text primary key, value text not null);
-- set to https://<project-ref>.supabase.co/functions/v1/telegram-notify for your project
insert into private.integration_settings (key, value)
values ('telegram_function_url', 'https://wsymmtgybruypuptwfwy.supabase.co/functions/v1/telegram-notify')
on conflict (key) do update set value = excluded.value;

create or replace function public.notify_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare url text;
begin
  select value into url from private.integration_settings where key = 'telegram_function_url';
  if url is not null and url <> '' then
    begin
      perform net.http_post(url := url, body := jsonb_build_object('type', 'new_user', 'id', new.id),
        headers := jsonb_build_object('Content-Type', 'application/json'), timeout_milliseconds := 8000);
    exception when others then null;  -- a sign-up never fails because of the notification
    end;
  end if;
  return new;
end $$;
revoke execute on function public.notify_new_user() from public, anon, authenticated;

drop trigger if exists profiles_notify_new on public.profiles;
create trigger profiles_notify_new after insert on public.profiles
  for each row when (new.status = 'pending') execute function public.notify_new_user();

-- idle sign-out was removed from the app
alter table public.app_settings drop column if exists idle_minutes;

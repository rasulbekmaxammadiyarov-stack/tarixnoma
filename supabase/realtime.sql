-- Live updates of the curriculum: materials (slides, lesson plans, videos, tests, games), topics and textbooks.
-- 1) Realtime: every INSERT / UPDATE / DELETE is pushed to open browsers (row-level security still decides who
--    receives a row). REPLICA IDENTITY FULL so updates / deletes carry the whole old row.
-- 2) updated_at is set by the database on every write (also for edits made outside the site).
-- 3) content_version(): a tiny signature (row count + latest change per table) that browsers check when the tab
--    comes back and every ~45 s, as a fallback when a realtime message was missed (offline, sleeping laptop).

alter table public.materials replica identity full;
alter table public.topics    replica identity full;
alter table public.books     replica identity full;

do $$
declare t text;
begin
  foreach t in array array['materials', 'topics', 'books'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists touch_materials on public.materials;
create trigger touch_materials before insert or update on public.materials for each row execute function public.touch_updated_at();
drop trigger if exists touch_topics on public.topics;
create trigger touch_topics before insert or update on public.topics for each row execute function public.touch_updated_at();
drop trigger if exists touch_books on public.books;
create trigger touch_books before insert or update on public.books for each row execute function public.touch_updated_at();

-- counts and timestamps only (no content); the whole table, so a change to a PRO row the caller cannot read
-- still refreshes the locked PRO names they see
create or replace function public.content_version() returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when (select public.has_access()) then jsonb_build_object(
    'materials', (select count(*) || ':' || coalesce(extract(epoch from max(updated_at))::text, '') from public.materials),
    'topics',    (select count(*) || ':' || coalesce(extract(epoch from max(updated_at))::text, '') from public.topics),
    'books',     (select count(*) || ':' || coalesce(extract(epoch from max(updated_at))::text, '') from public.books)
  ) end
$$;
revoke all on function public.content_version() from public, anon;
grant execute on function public.content_version() to authenticated;

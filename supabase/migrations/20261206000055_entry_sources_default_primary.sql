-- Every title with sources has a primary one: the first source added becomes
-- primary, and when the primary is removed the next oldest takes over. The
-- library reads a title's source chip, hiatus, paid, official and owned from
-- its primary (lib/data/source-links.ts, primarySource).
--
-- In the database rather than the actions so that every way a source arrives
-- — the web form, the iOS endpoints, bulk edit, the AniList link import, a
-- duplicate merge — gets the same default. A reader can still untick primary
-- afterwards; the app then falls back to the first source added.

create or replace function private.entry_sources_default_primary()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not new.is_primary and not exists (
    select 1 from public.entry_sources
    where entry_id = new.entry_id and is_primary
  ) then
    new.is_primary := true;
  end if;
  return new;
end $$;

create trigger entry_sources_default_primary_trg
  before insert on public.entry_sources
  for each row execute function private.entry_sources_default_primary();

create or replace function private.entry_sources_promote_primary()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- An AFTER ROW trigger fires once the statement is done, so deleting a
  -- whole entry's sources at once finds nothing left to promote.
  update public.entry_sources
  set is_primary = true
  where id = (
    select id from public.entry_sources
    where entry_id = old.entry_id
    order by id
    limit 1
  )
  and not exists (
    select 1 from public.entry_sources
    where entry_id = old.entry_id and is_primary
  );
  return null;
end $$;

create trigger entry_sources_promote_primary_trg
  after delete on public.entry_sources
  for each row when (old.is_primary)
  execute function private.entry_sources_promote_primary();

-- Titles that already have sources but no primary: the first one added.
update public.entry_sources es
set is_primary = true
where es.id in (
  select distinct on (entry_id) id
  from public.entry_sources
  order by entry_id, id
)
and not exists (
  select 1 from public.entry_sources x
  where x.entry_id = es.entry_id and x.is_primary
);

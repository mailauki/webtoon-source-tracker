-- Two additions for the library sync (lib/sync/refresh-library.ts).
--
-- 1. One sync per user at a time.
--
-- The library's background refresh, the Settings button, pull-to-refresh and
-- a second tab can all start /api/library-refresh together, and two full
-- MyAnimeList pulls racing each other's removal pass is how rows get archived
-- by mistake. A lease rather than a lock: PostgREST runs each call in its own
-- transaction, so an advisory lock would be released the moment it was taken.
-- A lease older than five minutes is treated as abandoned (a run killed by
-- the platform's timeout never reaches its release).
--
-- Same isolation as the token tables: the table lives in `private`, out of
-- PostgREST's reach, and only service_role may call the accessors.

create table private.library_sync_locks (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  started_at timestamptz not null default now()
);

alter table private.library_sync_locks enable row level security;
revoke all on private.library_sync_locks from public, anon, authenticated;

-- True when the caller now holds the lease.
create or replace function public.claim_library_sync(p_user_id uuid)
returns boolean
language sql
security definer
set search_path = ''
as $$
  insert into private.library_sync_locks as l (user_id, started_at)
  values (p_user_id, now())
  on conflict (user_id) do update set started_at = excluded.started_at
    where l.started_at < now() - interval '5 minutes'
  returning true;
$$;

revoke all on function public.claim_library_sync(uuid) from public, anon, authenticated;
grant execute on function public.claim_library_sync(uuid) to service_role;

create or replace function public.release_library_sync(p_user_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from private.library_sync_locks where user_id = p_user_id;
$$;

revoke all on function public.release_library_sync(uuid) from public, anon, authenticated;
grant execute on function public.release_library_sync(uuid) to service_role;

-- 2. AniList mirrors that failed.
--
-- A progress save writes MyAnimeList, then mirrors to AniList best-effort.
-- When that mirror fails the edit is safe on MyAnimeList and here, but AniList
-- is behind and nothing remembered it. This marks such a row so the next sync
-- retries the mirror alone. It cannot share pending_sync_at: the next pull
-- sees MyAnimeList's newer echo, takes it, and would clear the mark.

alter table public.user_entries
  add column anilist_pending_at timestamptz;

comment on column public.user_entries.anilist_pending_at is
  'Set when the AniList mirror of a saved edit failed; null once AniList has it.';

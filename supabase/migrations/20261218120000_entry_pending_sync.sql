-- Progress edited on the entry page is saved here first and pushed to the
-- sites later, when the user taps Sync. This marks a row whose local progress
-- (status, chapters, score) is ahead of MyAnimeList/AniList.
--
-- Null: the row matches the sites. A time: when the latest unpushed edit was
-- made. lib/sync/sync-list.ts holds such rows out of the MyAnimeList upsert,
-- the same way it holds out excluded rows, so a pull cannot revert an edit the
-- user has not synced yet. lib/progress/save-progress.ts clears it, guarded on
-- the value it read, so an edit made while a push is in flight stays pending.

alter table public.user_entries
  add column pending_sync_at timestamptz;

comment on column public.user_entries.pending_sync_at is
  'Set when progress was saved locally and not yet pushed to MyAnimeList/AniList; null once pushed.';

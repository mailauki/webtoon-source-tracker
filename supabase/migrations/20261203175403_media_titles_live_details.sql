-- A stored copy of what the entry page used to read live from MyAnimeList,
-- AniList and Jikan (chapter counts, genres, posters, credits, the authors'
-- other works). The page renders from this and refreshes it in the
-- background once it is a day old, so it no longer waits on three sites.
--
-- Public catalog data, like the rest of the row: readable through the
-- existing media_titles_select_all policy, written only by the service role.
alter table public.media_titles
  add column live_details    jsonb,
  add column live_details_at timestamptz;

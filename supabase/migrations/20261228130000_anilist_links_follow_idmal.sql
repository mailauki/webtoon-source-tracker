-- AniList's own idMal now corrects an AniList id already on file, rather than
-- only filling a missing one.
--
-- link_anilist_ids is fed by AniList's idMal (both syncs) or by a pair the
-- user confirmed (mergeDuplicatePair). An id already on a MAL row may instead
-- have come from a name match (rememberNameMatches, a search add), and a name
-- can be shared by two series: "Too Close for Comfort" is two manhwa on
-- AniList. Under fill-only, a wrong guess stayed for good — even after
-- AniList itself recorded which entry the MAL title is.
--
-- Rules, per MAL id in p_links (which may list several AniList entries when
-- AniList has more than one claiming the same MAL id):
--   1. Any other MAL row holding one of those AniList ids loses it: AniList
--      ties that entry to a different MAL title, so the id was a guess.
--   2. The MAL row keeps its id if it is one of the claimants; otherwise it
--      takes the lowest. Keeping a current claimant is what stops two
--      duplicates on AniList from swapping places on every sync.
--
-- p_links: [{ "mal_media_id": <int>, "anilist_media_id": <int> }, ...]

create or replace function public.link_anilist_ids(
  p_links       jsonb,
  p_user_on_mal uuid default null
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_mal_ids bigint[];
begin
  create temporary table links on commit drop as
    select distinct mal_media_id, anilist_media_id
      from (
        select (l ->> 'mal_media_id')::bigint     as mal_media_id,
               (l ->> 'anilist_media_id')::bigint as anilist_media_id
          from jsonb_array_elements(coalesce(p_links, '[]'::jsonb)) as l
      ) parsed
     where mal_media_id is not null
       and anilist_media_id is not null;

  update public.media_titles t
     set anilist_media_id = null
    from links l
   where t.media_type = 'manga'
     and t.anilist_media_id = l.anilist_media_id
     and t.mal_media_id is not null
     and t.mal_media_id <> l.mal_media_id;

  update public.media_titles t
     set anilist_media_id = c.anilist_media_id
    from (
      select distinct on (mal_media_id) mal_media_id, anilist_media_id
        from links
       order by mal_media_id, anilist_media_id
    ) c
   where t.media_type = 'manga'
     and t.mal_media_id = c.mal_media_id
     and (
       t.anilist_media_id is null
       or not exists (
         select 1 from links l
          where l.mal_media_id = t.mal_media_id
            and l.anilist_media_id = t.anilist_media_id
       )
     );

  select coalesce(array_agg(distinct mal_media_id), '{}') into v_mal_ids from links;
  drop table links;

  if cardinality(v_mal_ids) = 0 then
    return 0;
  end if;

  return public.merge_anilist_only_duplicates(v_mal_ids, p_user_on_mal);
end;
$$;

revoke all on function public.link_anilist_ids(jsonb, uuid)
  from public, anon, authenticated;
grant execute on function public.link_anilist_ids(jsonb, uuid)
  to service_role;

import "server-only";

import { kindForMalGenre } from "@/lib/data/mal-taxonomy";
import { slugify } from "@/lib/data/tag-items";
import { MalClient } from "@/lib/mal/client";
import { MalAuthError } from "@/lib/mal/errors";
import { linkAniListIds } from "@/lib/anilist/catalog";
import { findAniListByMalIds } from "@/lib/anilist/endpoints";
import { malGenresFor } from "@/lib/anilist/genres";
import { malAltTitles } from "@/lib/mal/alt-titles";
import { getMangaList } from "@/lib/mal/endpoints";
import type { MalListEntry } from "@/lib/mal/types";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ProgressReporter } from "./progress";
import { isStale } from "./staleness";

/**
 * Pulls a user's MyAnimeList manga list into Supabase.
 *
 * Writes land in two tables:
 *   media_titles — the shared catalog (upserted, owned by nobody)
 *   user_entries — this user's progress against those titles
 *
 * `entry_sources` is app-owned and NEVER touched here: those assignments are
 * hand-entered and irreplaceable, so sync must not be able to destroy them.
 */

const PAGE_SIZE = 100; // MAL's maximum
const MAX_PAGES = 50; // hard bound: 5,000 titles
const BATCH_SIZE = 500;

export type SyncResult = {
  skipped: boolean;
  titles: number;
  entries: number;
  removed: number;
  pages: number;
  durationMs: number;
};

/** Splits an array into fixed-size chunks for batched round trips. */
function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

/**
 * Writes MAL's genres into the tag vocabulary.
 *
 * MAL seeds; the database owns. Tags are inserted with ignoreDuplicates on
 * mal_genre_id — `on conflict do nothing`, never `do update` — so MAL can
 * bring a tag into existence and can never modify one that already exists.
 * That is what lets an admin rename "Girls Love" and have the new name survive
 * every later sync, and why there is no display_name column and no read-only
 * class of tag: the conflict those would resolve cannot occur.
 *
 * The title_tags links ARE re-evaluated every sync, so a title newly given a
 * genre by MAL picks it up. Only the tag entity is frozen after creation.
 * Re-evaluated, not blindly re-inserted: a link already on file for a title
 * is left alone rather than duplicated (see the dedupe below and migration
 * 20260909000002 for why a naive upsert doesn't do this on its own).
 *
 * Runs as the service role, which bypasses RLS — this needs no admin and no
 * policy of its own.
 */
export async function syncGenres(
  admin: ReturnType<typeof createAdminClient>,
  nodes: { id: number; genres?: { id: number; name: string }[] }[],
  idMap: Map<number, number>,
): Promise<void> {
  // Deduplicate by MAL genre id: the same genre appears on most titles.
  const genres = new Map<number, string>();
  for (const node of nodes) {
    for (const genre of node.genres ?? []) genres.set(genre.id, genre.name);
  }

  if (genres.size === 0) return;

  // This contract has a second, deliberately duplicated copy in
  // scripts/backfill-genres.ts's syncGenresBatch (that file can't import this
  // module — see its header comment), pinned there by
  // tests/backfill-genres.test.ts. If you touch this line, check that one
  // too. grep mal_genre_id to find it.
  const { error: tagError } = await admin.from("tags").upsert(
    [...genres].map(([id, name]) => ({
      mal_genre_id: id,
      slug: slugify(name),
      name,
      // MAL sends a flat list with no group, so the kind comes from the
      // taxonomy map rather than defaulting everything to "genre". This is
      // what puts Ecchi/Erotica/Hentai under the explicit kind the age gate
      // reads. Existing rows are untouched: the upsert below is `do nothing`.
      kind: kindForMalGenre(name),
    })),
    { onConflict: "mal_genre_id", ignoreDuplicates: true },
  );

  if (tagError) throw new Error(`Genre upsert failed: ${tagError.message}`);

  // Read back to map MAL genre ids to tag ids. Necessary because
  // ignoreDuplicates means the upsert returns nothing for rows it skipped.
  const { data: tagRows, error: readError } = await admin
    .from("tags")
    .select("id, mal_genre_id")
    .in("mal_genre_id", [...genres.keys()]);

  if (readError) throw new Error(`Genre lookup failed: ${readError.message}`);

  const tagIds = new Map(
    (tagRows ?? [])
      .filter((row) => row.mal_genre_id !== null)
      .map((row) => [row.mal_genre_id as number, row.id]),
  );

  const links = [];
  for (const node of nodes) {
    const titleId = idMap.get(node.id);
    // No catalog row means the title upsert skipped it; a null title_id would
    // violate the not-null constraint rather than degrade.
    if (!titleId) continue;

    for (const genre of node.genres ?? []) {
      const tagId = tagIds.get(genre.id);
      if (!tagId) continue;
      links.push({ title_id: titleId, tag_id: tagId, owner_id: null });
    }
  }

  if (links.length === 0) return;

  // Dedupe against the curated rows that already exist, then insert only the
  // missing links.
  //
  // This is NOT `.upsert({ onConflict: "title_id,tag_id" })`. PostgREST's
  // on_conflict param only ever becomes `ON CONFLICT (columns)` — a bare
  // column list with no predicate — so it can only target a full unique
  // constraint on exactly those columns. It cannot express `WHERE owner_id
  // is null`, so it cannot address title_tags_curated_uniq (see migration
  // 20260909000002), and title_tags_uniq needs all three columns including
  // owner_id, which every curated row leaves null and non-colliding (see the
  // same migration for why that constraint alone doesn't dedupe curated
  // rows). Confirmed against the actual client: @supabase/postgrest-js's
  // upsert() does `url.searchParams.set('on_conflict', onConflict)` and nothing
  // else — there is no options field for an index predicate. PostgREST itself
  // has no way to accept one either (tracked upstream as
  // PostgREST/postgrest#2123, still open). So there is no onConflict spelling
  // that reaches the partial index; read-then-insert is what's left.
  //
  // The read is scoped to just the titles in this sync, not the whole table,
  // and title_id is indexed (title_tags_title_idx), so this stays cheap even
  // as the catalog grows.
  const linkedTitleIds = [...new Set(links.map((link) => link.title_id))];
  const existingLinks = new Set<string>();

  for (const batch of chunk(linkedTitleIds, BATCH_SIZE)) {
    const { data, error } = await admin
      .from("title_tags")
      .select("title_id, tag_id")
      .is("owner_id", null)
      .in("title_id", batch);

    if (error) throw new Error(`Genre link lookup failed: ${error.message}`);
    for (const row of data ?? []) existingLinks.add(`${row.title_id}:${row.tag_id}`);
  }

  const newLinks = links.filter(
    (link) => !existingLinks.has(`${link.title_id}:${link.tag_id}`),
  );

  if (newLinks.length === 0) return;

  // Write per title, not in one big batch. A single batched insert spanning
  // many unrelated titles means one lost race — another sync inserting the
  // same (title_id, tag_id) between our read and our write — aborts the
  // WHOLE statement: Postgres rolls back every row in a failed INSERT, so
  // one collision on title 2's genre would silently drop titles 1, 3 and 4's
  // links too, even though nothing was wrong with them. Verified against
  // Postgres 17.11: a 4-row insert with one row already present raises
  // duplicate key value violates unique constraint "title_tags_curated_uniq"
  // and inserts zero of the four rows.
  //
  // Grouping by title_id narrows the blast radius to "the racing title's
  // links may be incomplete this run" instead of "an arbitrary unrelated
  // title's links vanished." A title has a handful of genres, so this grain
  // is small and natural, not an arbitrary chunk boundary.
  //
  // A 23505 (unique_violation) on a title's insert means someone else's sync
  // already wrote the row we wanted — the desired end state (this title
  // linked to this genre) already holds, so that is success, not failure.
  // Only 23505 is swallowed: any other code (a dropped connection, an RLS/
  // policy change, a constraint we don't expect) still throws, exactly as
  // before — silently ignoring every error is what let the original bug hide
  // in the first place.
  const linksByTitle = new Map<number, typeof newLinks>();
  for (const link of newLinks) {
    const existing = linksByTitle.get(link.title_id);
    if (existing) existing.push(link);
    else linksByTitle.set(link.title_id, [link]);
  }

  for (const rows of linksByTitle.values()) {
    const { error } = await admin.from("title_tags").insert(rows);
    if (error && error.code !== "23505") {
      throw new Error(`Genre link failed: ${error.message}`);
    }
  }
}

/**
 * Pages through the user's whole MAL manga list.
 *
 * `complete` is false when the page bound was hit before MAL said there was
 * no more — which the removal guard in syncMalList depends on knowing.
 *
 * `onPage` hears how many entries have arrived after each page, for a
 * progress bar; MAL does not say how many pages there will be.
 */
export async function fetchMalList(
  client: MalClient,
  onPage?: (entriesSoFar: number) => void,
): Promise<{ entries: MalListEntry[]; pages: number; complete: boolean }> {
  const entries: MalListEntry[] = [];
  let pages = 0;

  for (let page = 0; page < MAX_PAGES; page++) {
    const result = await getMangaList(client, {
      limit: PAGE_SIZE,
      offset: page * PAGE_SIZE,
    });

    entries.push(...result.data);
    pages++;
    onPage?.(entries.length);

    if (!result.paging.next) return { entries, pages, complete: true };
  }

  return { entries, pages, complete: false };
}

export async function syncMalList(
  userId: string,
  options: { force?: boolean; onProgress?: ProgressReporter } = {},
): Promise<SyncResult> {
  const startedAt = Date.now();
  const admin = createAdminClient();

  const empty = (skipped: boolean): SyncResult => ({
    skipped,
    titles: 0,
    entries: 0,
    removed: 0,
    pages: 0,
    durationMs: Date.now() - startedAt,
  });

  const { data: connection } = await admin
    .from("mal_connections")
    .select("status, last_synced_at")
    .eq("user_id", userId)
    .maybeSingle();

  // Expired, not absent: say so, or a refresh reads "Already up to date"
  // while Settings shows the connection expired.
  if (connection?.status === "needs_reauth") {
    throw new MalAuthError();
  }
  if (!connection || connection.status !== "active") {
    return empty(true);
  }

  if (!options.force && !isStale(connection.last_synced_at)) {
    return empty(true);
  }

  const report = options.onProgress;

  // --- 1. Page through the list -------------------------------------------
  //
  // MAL never says how long the list is, so the bar estimates from how many
  // live entries the library already holds — the list is usually about that
  // long — and never claims more than most of this step until MAL says done.
  let expected = 0;
  if (report) {
    report("Reading your MyAnimeList list", 0);
    const { count } = await admin
      .from("user_entries")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .is("archived_at", null);
    expected = count ?? 0;
  }

  const { entries: collected, pages, complete } = await fetchMalList(
    new MalClient(userId),
    report
      ? (fetched) =>
          report(
            "Reading your MyAnimeList list",
            0.5 * Math.min(0.95, fetched / Math.max(expected, fetched + PAGE_SIZE)),
          )
      : undefined,
  );

  if (collected.length === 0) {
    // An empty list is legitimate, but so is a MAL hiccup. Do not run the
    // removal step here — see the guard below for why that matters.
    await admin
      .from("mal_connections")
      .update({ last_synced_at: new Date().toISOString() })
      .eq("user_id", userId);
    return { ...empty(false), pages };
  }

  // --- 2. Upsert the shared catalog ---------------------------------------
  report?.("Updating titles", 0.5);

  // Deduplicate first: MAL can return the same title twice across pages if the
  // list is edited mid-sync, and a batch upsert with duplicate conflict keys
  // fails ("cannot affect row a second time").
  const titleRows = new Map<number, {
    media_type: "manga";
    mal_media_id: number;
    title: string;
    title_en: string | null;
    // Every other name MAL knows the title by, so the search page can find
    // it by any of them. See collectAltTitles.
    alt_titles: string[];
    main_picture_url: string | null;
    mal_media_kind: string | null;
    num_chapters: number | null;
    num_volumes: number | null;
    mal_status: string | null;
    // MAL's content rating. Already on the node — `nsfw` has been in
    // LIST_FIELDS since the search page needed it — and now kept, so the
    // library and the collections can leave adult titles out for a user who
    // asked them to. Null when MAL sends nothing, which reads as safe; see
    // lib/data/nsfw.ts.
    nsfw: string | null;
    synced_at: string;
  }>();

  const now = new Date().toISOString();

  for (const { node } of collected) {
    titleRows.set(node.id, {
      media_type: "manga",
      mal_media_id: node.id,
      title: node.title,
      title_en: node.alternative_titles?.en || null,
      alt_titles: malAltTitles(node),
      main_picture_url: node.main_picture?.large ?? node.main_picture?.medium ?? null,
      mal_media_kind: node.media_type ?? null,
      num_chapters: node.num_chapters ?? null,
      num_volumes: node.num_volumes ?? null,
      mal_status: node.status ?? null,
      nsfw: node.nsfw ?? null,
      synced_at: now,
    });
  }

  for (const batch of chunk([...titleRows.values()], BATCH_SIZE)) {
    const { error } = await admin
      .from("media_titles")
      .upsert(batch, { onConflict: "media_type,mal_media_id" });
    if (error) throw new Error(`Catalog upsert failed: ${error.message}`);
  }

  // Map MAL ids -> catalog ids so user_entries can reference them.
  const malIds = [...titleRows.keys()];
  const idMap = new Map<number, number>();

  for (const batch of chunk(malIds, BATCH_SIZE)) {
    const { data, error } = await admin
      .from("media_titles")
      .select("id, mal_media_id")
      .eq("media_type", "manga")
      .in("mal_media_id", batch);

    if (error) throw new Error(`Catalog lookup failed: ${error.message}`);
    // The query filtered on `mal_media_id`, so every row here has one; the
    // narrowing is for the compiler's benefit, since the column is nullable
    // now that the catalog can also hold AniList-only titles.
    for (const row of data ?? []) {
      if (row.mal_media_id !== null) idMap.set(row.mal_media_id, row.id);
    }
  }

  report?.("Updating genres", 0.6);

  // Genres are catalog-level facts, so they are written with the catalog
  // rather than per user. A failure here must not fail the sync: the user's
  // progress is the point of this function, and a missing genre tag is
  // cosmetic.
  try {
    await syncGenres(admin, collected.map((c) => c.node), idMap);
  } catch (error) {
    console.error("Genre sync failed:", error);
  }

  // And AniList's genres for the same titles, onto the same tags, so a title
  // is filed under every genre either site gives it. The two are merged,
  // not reconciled: a genre one site gives is a reasonable place for a
  // reader to look for the title.
  //
  // Anonymous and batched 50 ids a request, so it needs no AniList account.
  // Separate from the MAL half so either failing leaves the other's tags in
  // place; an AniList outage or rate limit costs these links until the next
  // sync, and nothing else.
  let anilist = new Map<number, { anilistId: number; genres: string[] }>();
  try {
    anilist = await findAniListByMalIds([...idMap.keys()]);
    await syncGenres(
      admin,
      [...anilist].map(([malId, match]) => ({
        id: malId,
        genres: malGenresFor(match.genres),
      })),
      idMap,
    );
  } catch (error) {
    console.error("AniList genre sync failed:", error);
  }

  report?.("Matching titles with AniList", 0.7);

  // The same lookup also says which AniList entry each of these titles is,
  // and that is what catches a duplicate: a title the catalog already held as
  // an AniList-only row before it reached this MyAnimeList list. The two are
  // merged into the MAL row here, before the entries below are written, so
  // this user's copy lands on the row MAL's progress is about to be written
  // to. A failure costs the merge until the next sync, never the sync itself.
  try {
    await linkAniListIds(
      admin,
      [...anilist].map(([malMediaId, match]) => ({
        malMediaId,
        anilistMediaId: match.anilistId,
      })),
      userId,
    );
  } catch (error) {
    console.error("Merging AniList duplicates failed:", error);
  }

  // --- 3. Upsert this user's entries --------------------------------------
  report?.("Saving your progress", 0.8);

  const entryRows = [];

  for (const entry of collected) {
    const titleId = idMap.get(entry.node.id);
    // list_status is optional in MAL's schema; without it there is no progress
    // to record, so skip rather than invent defaults.
    if (!titleId || !entry.list_status) continue;

    entryRows.push({
      user_id: userId,
      title_id: titleId,
      list_status: entry.list_status.status,
      num_chapters_read: entry.list_status.num_chapters_read,
      num_volumes_read: entry.list_status.num_volumes_read,
      score: entry.list_status.score,
      is_rereading: entry.list_status.is_rereading,
      mal_updated_at: entry.list_status.updated_at ?? null,
      synced_at: now,
    });
  }

  // Rows this sync must not write over, for three different reasons.
  //
  // Archived: the user removed the title. Writing its progress back from
  // MyAnimeList would make the removal look like it had silently failed, with
  // the title reappearing on the shelf at the next sync.
  //
  // sync_to_mal = false: the user detached this title from MyAnimeList, either
  // by excluding it or by removing it there while keeping it here. Their local
  // progress is now the only copy that moves — lib/progress/save-progress.ts writes
  // such a row from the request rather than from MAL's echo — so overwriting
  // it here would silently undo every edit they make, and MAL's copy is stale
  // or absent in exactly the case that matters.
  //
  // pending_sync_at set: the user saved progress on the entry page that has
  // not been pushed yet. MyAnimeList's copy is the old one, so taking it would
  // revert the edit before Sync ever sends it.
  const { data: protectedRows, error: protectedError } = await admin
    .from("user_entries")
    .select("title_id, archived_at, sync_to_mal, pending_sync_at")
    .eq("user_id", userId)
    .or("archived_at.not.is.null,sync_to_mal.eq.false,pending_sync_at.not.is.null");

  if (protectedError) {
    throw new Error(`Protected-row lookup failed: ${protectedError.message}`);
  }

  // Archived is tracked separately for its own comment in the removal step
  // below. Every protected row is exempt from that step too: it is held out of
  // liveRows, which is what the step keeps, so without the exemption a row
  // with an unsynced edit would be read as "gone from MyAnimeList" and
  // deleted along with its entry_sources.
  const archived = new Set(
    (protectedRows ?? [])
      .filter((r) => r.archived_at !== null)
      .map((r) => r.title_id),
  );
  const protectedIds = new Set((protectedRows ?? []).map((r) => r.title_id));
  const liveRows = entryRows.filter((r) => !protectedIds.has(r.title_id));

  for (const batch of chunk(liveRows, BATCH_SIZE)) {
    const { error } = await admin
      .from("user_entries")
      .upsert(batch, { onConflict: "user_id,title_id" });
    if (error) throw new Error(`Entry upsert failed: ${error.message}`);
  }

  // --- 4. Removals, heavily guarded ---------------------------------------
  report?.("Checking for removed titles", 0.9);

  //
  // Deleting entries that are no longer on MAL cascades to entry_sources,
  // destroying hand-entered source assignments. If MAL returned a partial list
  // (a failed page, a transient error), an unguarded delete would wipe data
  // that cannot be recovered. So removals only run when BOTH hold:
  //   a) every page was fetched without error, and
  //   b) the fetched count is more than half of what we already have.
  let removed = 0;

  // Live rows only: an archived title is not something MAL was expected to
  // return, so counting it would make the "did MAL send at least half of what
  // we hold" guard stricter than it should be and suppress real removals.
  const { count: existingCount } = await admin
    .from("user_entries")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .is("archived_at", null);

  // TODO(soft-delete): this is a hard delete, and it cascades to entry_sources
  // — the hand-entered data no sync can rebuild. The 50% guard below makes a
  // truncated MAL response non-destructive, but a genuine MAL-side deletion is
  // still irreversible here. Consider an `archived_at` column so removals are
  // recoverable. Highest-consequence code in the app; see TODO.md.
  const looksComplete =
    complete && (existingCount ?? 0) > 0 &&
    entryRows.length > (existingCount ?? 0) * 0.5;

  if (looksComplete && entryRows.length > 0) {
    const keepTitleIds = liveRows.map((r) => r.title_id);
    // Guarded above: an empty list would render `not in ()`, which is invalid
    // SQL and would otherwise delete the user's whole library.

    // Titles that do not exist on MyAnimeList are exempt from removal, and
    // this is load-bearing rather than a refinement. The rule above is "MAL
    // did not return it, so the user removed it there" — which is only sound
    // for titles MAL could have returned. An AniList-only entry is absent from
    // every MAL response by definition, so without this it would be deleted on
    // the first sync after it was added, cascading to the hand-entered
    // entry_sources that no sync can rebuild.
    const { data: anilistOnly, error: anilistOnlyError } = await admin
      .from("media_titles")
      .select("id")
      .is("mal_media_id", null);

    if (anilistOnlyError) {
      throw new Error(`Removal guard failed: ${anilistOnlyError.message}`);
    }

    // The second exemption, and the reason sync_to_mal is not merely the
    // mirror image of sync_to_anilist. The rule this delete implements is
    // "MyAnimeList did not return it, so the user removed it there" — and
    // that inference only holds while the app is actually keeping the title
    // on MyAnimeList. Once the user has excluded it, they may well delete it
    // there on purpose and still want it tracked here, so its absence from
    // the response stops being evidence of anything.
    const { data: excluded, error: excludedError } = await admin
      .from("user_entries")
      .select("title_id")
      .eq("user_id", userId)
      .eq("sync_to_mal", false);

    if (excludedError) {
      throw new Error(`Removal guard failed: ${excludedError.message}`);
    }

    // Fail closed: if either exempt set could not be read, the throws above
    // skip the delete entirely. Stale rows are recoverable by the next sync;
    // a wrongly deleted entry and its entry_sources are not.
    const exempt = [
      ...(anilistOnly ?? []).map((r) => r.id),
      ...(excluded ?? []).map((r) => r.title_id),
      // Already removed by the user. MAL not returning them is expected, and
      // deleting the row would destroy the entry_sources that archiving was
      // chosen to preserve.
      ...archived,
      // Held out of the upsert above, so not in keepTitleIds either.
      ...protectedIds,
    ];
    const keep = [...new Set([...keepTitleIds, ...exempt])];

    const { data: deleted, error } = await admin
      .from("user_entries")
      .delete()
      .eq("user_id", userId)
      .not("title_id", "in", `(${keep.join(",")})`)
      .select("id");

    if (error) throw new Error(`Removal failed: ${error.message}`);
    removed = deleted?.length ?? 0;
  }

  // --- 5. Mark synced ------------------------------------------------------
  await admin
    .from("mal_connections")
    .update({ last_synced_at: now })
    .eq("user_id", userId);

  return {
    skipped: false,
    titles: titleRows.size,
    entries: entryRows.length,
    removed,
    pages,
    durationMs: Date.now() - startedAt,
  };
}

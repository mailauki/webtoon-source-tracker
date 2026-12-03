import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { after } from "next/server";

import { getMediaExtras } from "@/lib/anilist/endpoints";
import type { AniListMediaExtras } from "@/lib/anilist/types";
import { mergeAuthors } from "@/lib/data/author-works";
import { getMalLiveDetails, type MalLiveDetails } from "@/lib/mal/endpoints";
import { getPersonManga, type MalPersonWork } from "@/lib/mal/jikan";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database, Json } from "@/lib/supabase/types";
import { isStale } from "@/lib/sync/staleness";

/**
 * What the entry page shows from MyAnimeList, AniList and Jikan, stored on
 * the title (media_titles.live_details) so the page renders from the
 * database instead of waiting on three sites.
 *
 * Either site may be null — down when last asked, or not having the title —
 * and the page treats that exactly as it treated a failed live read.
 */
export type LiveDetails = {
  anilist: AniListMediaExtras | null;
  mal: MalLiveDetails | null;
  /** The MAL-credited authors' other manga, from Jikan. */
  malWorks: MalPersonWork[];
};

type LiveTitle = {
  id: number;
  mal_media_id: number | null;
  anilist_media_id: number | null;
  live_details?: Json | null;
  live_details_at?: string | null;
};

/** A day: catalog details change slowly, and a refresh is one button away. */
export const LIVE_DETAILS_STALE_MINUTES = 24 * 60;

const EMPTY: LiveDetails = { anilist: null, mal: null, malWorks: [] };

/** Asks the sites. Null when neither answered, so nothing is overwritten. */
export async function fetchLiveDetails(title: LiveTitle): Promise<LiveDetails | null> {
  const [anilist, mal] = await Promise.all([
    // Always with works: public data shared by every reader, so the stored
    // copy carries them and Pro decides at render time whether they show.
    getMediaExtras({
      anilistMediaId: title.anilist_media_id,
      malMediaId: title.mal_media_id,
      withWorks: true,
    }),
    title.mal_media_id === null ? null : getMalLiveDetails(title.mal_media_id),
  ]);
  if (!anilist && !mal) return null;

  const { authors } = mergeAuthors(mal?.authors ?? null, anilist?.staff);
  // Capped: Jikan allows about three requests a second.
  const malWorks = await Promise.all(
    authors
      .flatMap((author) => (author.mal ? [author.mal.id] : []))
      .slice(0, 3)
      .map(getPersonManga),
  );

  return { anilist, mal, malWorks: malWorks.flat() };
}

/** Asks the sites and stores the answer. Returns what was stored, or null. */
export async function refreshLiveDetails(title: LiveTitle): Promise<LiveDetails | null> {
  const details = await fetchLiveDetails(title);
  if (!details) return null;

  const { error } = await createAdminClient()
    .from("media_titles")
    .update({
      live_details: details as unknown as Json,
      live_details_at: new Date().toISOString(),
    })
    .eq("id", title.id);
  if (error) console.error("[live-details] store failed:", error);

  return details;
}

/**
 * The stored copy, at once. A copy over a day old is refreshed after the
 * response is sent, so it shows on the next render. Only a title never read
 * before waits on the sites.
 */
export function readLiveDetails(title: LiveTitle): Promise<LiveDetails> {
  const stored = title.live_details as LiveDetails | null | undefined;
  if (stored) {
    if (isStale(title.live_details_at ?? null, LIVE_DETAILS_STALE_MINUTES)) {
      after(() => refreshLiveDetails(title));
    }
    return Promise.resolve(stored);
  }
  return refreshLiveDetails(title).then((details) => details ?? EMPTY);
}

/**
 * Brings the oldest stored copies in one user's library up to date, after a
 * library refresh, so entry pages open on recent details without each one
 * having waited for its first visit.
 *
 * One title at a time: each can cost three Jikan requests, and Jikan allows
 * about three a second.
 * ponytail: fixed cap per run; move to a queue if libraries outgrow it.
 */
export async function refreshStaleLiveDetails(
  supabase: SupabaseClient<Database>,
  userId: string,
  limit = 20,
): Promise<void> {
  // Repeated presses must not stack runs of the same fan-out.
  // ponytail: per-instance guard; a DB marker if instances multiply.
  if (refreshing.has(userId)) return;
  refreshing.add(userId);
  try {
    await refreshOldest(supabase, userId, limit);
  } finally {
    refreshing.delete(userId);
  }
}

const refreshing = new Set<string>();

async function refreshOldest(
  supabase: SupabaseClient<Database>,
  userId: string,
  limit: number,
): Promise<void> {
  const cutoff = new Date(Date.now() - LIVE_DETAILS_STALE_MINUTES * 60_000).toISOString();
  const { data, error } = await supabase
    .from("media_titles")
    .select("id, mal_media_id, anilist_media_id, user_entries!inner (user_id)")
    .eq("user_entries.user_id", userId)
    .or(`live_details_at.is.null,live_details_at.lt.${cutoff}`)
    .order("live_details_at", { ascending: true, nullsFirst: true })
    .limit(limit);
  if (error) {
    console.error("[live-details] stale lookup failed:", error);
    return;
  }

  for (const title of data) await refreshLiveDetails(title);
}

"use server";

import { revalidatePath } from "next/cache";

import { verifySession } from "@/lib/auth/dal";
import { refreshLiveDetails } from "@/lib/data/live-details";
import { createClient } from "@/lib/supabase/server";

/**
 * Asks MyAnimeList, AniList and Jikan again for one title's details and
 * stores the answer, for the entry page's refresh button.
 *
 * The entry is read with the request-scoped client, so RLS keeps a reader to
 * titles in their own library; the write itself is to the shared catalog row.
 */
export async function refreshEntryDetails(entryId: number): Promise<{ ok: boolean }> {
  await verifySession();
  if (!Number.isInteger(entryId) || entryId <= 0) return { ok: false };

  const supabase = await createClient();
  const { data } = await supabase
    .from("user_entries")
    .select("media_titles!inner (id, mal_media_id, anilist_media_id)")
    .eq("id", entryId)
    .maybeSingle();
  if (!data) return { ok: false };

  const details = await refreshLiveDetails(data.media_titles);
  revalidatePath(`/entry/${entryId}`);
  return { ok: details !== null };
}

import "server-only";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { describeMirror, mirrorToAniList } from "@/lib/anilist/mirror";
import { enforceRemovalRules } from "@/lib/entries/removal-rules";
import { MalClient } from "@/lib/mal/client";
import { updateListStatus } from "@/lib/mal/endpoints";
import { MAL_LIST_STATUSES } from "@/lib/mal/types";
import { linkedSites, syncTargets } from "@/lib/data/sync-targets";
import { describeSyncError } from "@/lib/sync/errors";
import type { Database } from "@/lib/supabase/types";

/*
 * The progress save, shared by the web's server action
 * (app/actions/progress.ts) and the iOS app's endpoint
 * (app/api/entries/[id]/progress). Each authenticates its own way and passes
 * a Supabase client acting as that user, so RLS scopes every query here. It
 * lives outside the actions file because everything a "use server" module
 * exports becomes a client-callable action.
 */

export type ProgressState =
  | { ok: true; message: string }
  | {
      ok: false;
      error: string;
      needsReauth?: boolean;
      /** Where to reconnect the expired site, set with needsReauth. */
      reconnect?: string;
      rateLimited?: boolean;
    }
  | null;

export const patchSchema = z.object({
  entryId: z.coerce.number().int().positive(),
  numChaptersRead: z
    .union([z.literal(""), z.coerce.number().int().min(0).max(10_000)])
    .optional(),
  listStatus: z.enum(MAL_LIST_STATUSES).optional(),
  score: z
    .union([z.literal(""), z.coerce.number().int().min(0).max(10)])
    .optional(),
  /**
   * Chapters to add to (or, negative, take from) the stored count, for the
   * one-tap +1 and the stepper. Relative on purpose: the page that sent it may
   * be a stale copy (the service worker's, offline), and an absolute "read + 1"
   * from that copy would overwrite newer progress. Ignored when
   * numChaptersRead is also sent, since a typed number is what the user meant.
   */
  increment: z
    .union([z.literal(""), z.coerce.number().int().min(-50).max(50)])
    .optional(),
  /**
   * The chapter count the editor was counting up to — higher than the stored
   * one when AniList is ahead of MyAnimeList. Only ever raises the completion
   * threshold below (it is maxed with the stored count), so a forged value can
   * delay an auto-complete on the sender's own entry, never cause one.
   */
  total: z.union([z.literal(""), z.coerce.number().int().positive()]).optional(),
});

export type ProgressInput = z.infer<typeof patchSchema>;

/**
 * Updates progress on MyAnimeList, then mirrors the result locally.
 *
 * Order matters and is not negotiable: MAL is the source of truth, so the
 * write goes there FIRST. If it fails, nothing is written locally — the cache
 * must never be ahead of MAL. On success we store MAL's *echoed* values rather
 * than what we sent, because MAL clamps (e.g. chapters capped at num_chapters).
 */
export async function saveProgress(
  supabase: SupabaseClient<Database>,
  userId: string,
  input: ProgressInput,
): Promise<ProgressState> {
  const state = await writeProgress(supabase, userId, input);
  // A new status can make the title match a removal rule. The save has
  // already happened, so a failure here must not report it as failed.
  if (state?.ok && input.listStatus) {
    await enforceRemovalRules(supabase, userId, [input.entryId]).catch(() => null);
  }
  return state;
}

async function writeProgress(
  supabase: SupabaseClient<Database>,
  userId: string,
  { entryId, ...fields }: ProgressInput,
): Promise<ProgressState> {
  const entry = await loadEntry(supabase, userId, entryId);
  if (!entry) return { ok: false, error: "That title isn't in your library." };

  const malMediaId = entry.media_titles.mal_media_id;
  const patch = buildPatch(entry, fields);

  // A row with edits saved locally but not yet pushed (see saveProgressLocal)
  // sends all of them, not only this request's field. Otherwise a +1 from a
  // library card would come back with MyAnimeList's old status and score in
  // the echo and overwrite the unsynced ones. It is also what makes a push
  // (pushProgress) a call with an empty patch.
  const seen = entry.pending_sync_at;
  if (seen) {
    // The column is plain text; every value in it came through this file's
    // schema or MyAnimeList's own list, so it is one of these.
    patch.status ??= entry.list_status as Patch["status"];
    patch.num_chapters_read ??= entry.num_chapters_read;
    patch.score ??= entry.score;
  }

  if (Object.keys(patch).length === 0) {
    return { ok: false, error: "Nothing to update." };
  }

  // Every local write below also marks the row synced, but only if no newer
  // local edit landed while the request was out: such an edit changes
  // pending_sync_at, the update then matches nothing, and the row stays
  // pending with the newer values rather than taking this echo over them.
  const update = (fields: Database["public"]["Tables"]["user_entries"]["Update"]) => {
    const query = supabase.from("user_entries").update(fields).eq("id", entryId);
    return seen ? query.eq("pending_sync_at", seen) : query.is("pending_sync_at", null);
  };

  // --- AniList-only titles never touch MyAnimeList --------------------------
  //
  // A title MAL does not have cannot be written there, so the MAL-first rule
  // below has nothing to apply to. These entries mirror AniList instead, and
  // the mirror is the ONLY remote write — so unlike the MAL path it is not
  // best-effort: if it fails, the local copy must not move either, or the app
  // would show progress that exists nowhere else.
  if (malMediaId === null) {
    // Excluded from AniList, and AniList is the only place this title exists.
    // There is nowhere to write it, so the edit is refused rather than saved
    // locally — a local-only change would be invisible to every sync and
    // would look like the app had silently lost it.
    if (!entry.sync_to_anilist) {
      return {
        ok: false,
        error:
          "This title is set not to sync to AniList, and AniList is the only site that has it. Turn syncing back on to record progress.",
      };
    }

    const outcome = await mirrorToAniList(userId, entry.media_titles, {
      status: patch.status ?? "reading",
      num_chapters_read: patch.num_chapters_read ?? entry.num_chapters_read,
      num_volumes_read: 0,
      score: patch.score ?? 0,
      is_rereading: false,
    });

    if (outcome !== "saved") {
      return outcome === "needs_reauth"
        ? {
            ok: false,
            needsReauth: true,
            reconnect: "/api/anilist/connect",
            error: "Your AniList connection expired. Please reconnect.",
          }
        : {
            ok: false,
            error: "AniList didn't take that change. It's saved here and will sync later.",
          };
    }

    const { error: anilistWriteError } = await update({
      ...localFields(patch),
      // The MAL path below stores what MyAnimeList echoed back; AniList's
      // mutation returns no timestamp, so the edit's own time is the honest
      // value. Without it the row would keep its old position under the
      // library's "recently updated" sort despite having just changed.
      mal_updated_at: new Date().toISOString(),
      synced_at: new Date().toISOString(),
      pending_sync_at: null,
    });

    if (anilistWriteError) {
      return {
        ok: false,
        error: "Saved to AniList, but the local copy didn't refresh. Refresh your library to catch up.",
      };
    }

    revalidatePath(`/entry/${entryId}`);
    revalidatePath("/library");
    return { ok: true, message: "Saved to AniList." };
  }

  // --- MAL first, unless this title is excluded from it ---------------------
  //
  // With MyAnimeList excluded there is nothing to write there and nothing to
  // echo back, so the local row becomes the record of this edit. It is written
  // from `patch` rather than from MAL's response — the one case where the
  // local copy is allowed to lead rather than mirror — and then mirrored on to
  // AniList below if that side is still enabled.
  if (!entry.sync_to_mal) {
    const now = new Date().toISOString();
    // Left pending while AniList still has to take it: cleared below once it
    // has, so a failed mirror can be pushed again.
    const { error: localError } = await supabase
      .from("user_entries")
      .update({
        ...localFields(patch),
        mal_updated_at: now,
        synced_at: now,
      })
      .eq("id", entryId);

    if (localError) {
      return { ok: false, error: "That change couldn't be saved." };
    }

    // AniList still gets it unless it is excluded too. Best-effort, as on the
    // MAL path: the local row already holds the edit.
    const outcome = entry.sync_to_anilist
      ? await mirrorToAniList(userId, entry.media_titles, {
          status: patch.status ?? "reading",
          num_chapters_read: patch.num_chapters_read ?? entry.num_chapters_read,
          num_volumes_read: 0,
          score: patch.score ?? 0,
          is_rereading: false,
        })
      : null;
    // A failed mirror leaves the row pending: AniList is the only site this
    // edit goes to, so a push is how it gets there.
    if (outcome !== "needs_reauth" && outcome !== "failed") {
      await update({ pending_sync_at: null, anilist_pending_at: null });
    }
    const mirrored = outcome ? describeMirror(outcome) : null;

    revalidatePath(`/entry/${entryId}`);
    revalidatePath("/library");

    return {
      ok: true,
      message: mirrored
        ? `Saved. Not synced to MyAnimeList. ${mirrored}`
        : "Saved. Not synced to MyAnimeList or AniList.",
    };
  }

  let echoed;
  try {
    const client = new MalClient(userId);
    echoed = await updateListStatus(client, malMediaId, patch);
  } catch (cause) {
    // Nothing written from MAL — the row keeps the edit, and stays pending
    // if it was, for the next push.
    const failure = describeSyncError(cause, "MyAnimeList");
    if (failure.needsReauth) revalidatePath("/library");
    return { ok: false, ...failure };
  }

  // --- then mirror MAL's response -----------------------------------------
  const { error: writeError } = await update({
    list_status: echoed.status,
    num_chapters_read: echoed.num_chapters_read,
    num_volumes_read: echoed.num_volumes_read,
    score: echoed.score,
    is_rereading: echoed.is_rereading,
    mal_updated_at: echoed.updated_at ?? new Date().toISOString(),
    synced_at: new Date().toISOString(),
    pending_sync_at: null,
  });

  if (writeError) {
    // MAL succeeded, so the user's data is safe; only our cache is stale.
    return {
      ok: false,
      error: "Saved to MyAnimeList, but the local copy didn't refresh. Refresh your library to catch up.",
    };
  }

  // --- then AniList, best-effort -------------------------------------------
  // Only after MAL and the local copy both hold the edit. It never fails the
  // save: see mirrorToAniList for why. Skipped entirely when the user has
  // excluded this title from AniList.
  //
  // A failure is remembered on the row (anilist_pending_at), so the next sync
  // retries it rather than leaving AniList quietly behind.
  const outcome = entry.sync_to_anilist
    ? await mirrorToAniList(userId, entry.media_titles, echoed)
    : null;
  await markAniListMirror(supabase, entryId, outcome);
  const mirrored = outcome ? describeMirror(outcome) : null;

  revalidatePath(`/entry/${entryId}`);
  revalidatePath("/library");

  return {
    ok: true,
    message: mirrored ? `Saved to MyAnimeList. ${mirrored}` : "Saved to MyAnimeList.",
  };
}

/**
 * Records whether AniList took a mirrored edit: set on a failure, cleared on
 * anything that means there is nothing left to send. Not guarded on
 * pending_sync_at like the writes above: it is about AniList only.
 */
async function markAniListMirror(
  supabase: SupabaseClient<Database>,
  entryId: number,
  outcome: Awaited<ReturnType<typeof mirrorToAniList>> | null,
) {
  const failed = outcome === "failed" || outcome === "needs_reauth";
  await supabase
    .from("user_entries")
    .update({ anilist_pending_at: failed ? new Date().toISOString() : null })
    .eq("id", entryId);
}

/**
 * Saves progress to the library only, for the sites to get on the next push.
 *
 * The entry page's model: edits land here as they are made, and Sync
 * (pushProgress) sends them on. The row is marked pending with this edit's
 * time, never an older one: a push clears the mark only if it still holds the
 * value the push read, so a later edit must change it to stay pending.
 *
 * The one refusal is the same as the immediate path's: a title only AniList
 * has, with AniList syncing off, has nowhere a push could ever send it.
 */
export async function saveProgressLocal(
  supabase: SupabaseClient<Database>,
  userId: string,
  { entryId, ...fields }: ProgressInput,
): Promise<ProgressState> {
  const entry = await loadEntry(supabase, userId, entryId);
  if (!entry) return { ok: false, error: "That title isn't in your library." };

  // Marked pending only when a connected site would take the push; a title
  // whose sites are all unlinked has nothing to sync and nothing to wait on.
  const [{ data: mal }, { data: anilist }] = await Promise.all([
    supabase.from("mal_connections").select("status").eq("user_id", userId).maybeSingle(),
    supabase.from("anilist_connections").select("status").eq("user_id", userId).maybeSingle(),
  ]);
  const { targets, nowhereToSave, label } = syncTargets(entry, linkedSites(mal, anilist));
  if (nowhereToSave) {
    return {
      ok: false,
      error:
        "This title is set not to sync to AniList, and AniList is the only site that has it. Turn syncing back on to record progress.",
    };
  }

  const patch = buildPatch(entry, fields);
  if (Object.keys(patch).length === 0) {
    return { ok: false, error: "Nothing to update." };
  }

  const now = new Date().toISOString();
  const { error } = await supabase
    .from("user_entries")
    .update({
      ...localFields(patch),
      mal_updated_at: now,
      pending_sync_at: targets.length > 0 ? now : null,
    })
    .eq("id", entryId);

  if (error) return { ok: false, error: "That change couldn't be saved." };

  if (patch.status) {
    await enforceRemovalRules(supabase, userId, [entryId]).catch(() => null);
  }

  // Then on to the sites, once the reply has gone: the save is already
  // safe here, so the reader is not kept waiting on MyAnimeList. A push that
  // fails leaves the row pending for the next sync (or Retry sync) to send.
  // ponytail: no debounce — three quick +1s are three pushes, each sending
  // the latest row; batch them if MyAnimeList's rate limit starts to bite.
  if (targets.length > 0) {
    after(() =>
      pushProgress(supabase, userId, entryId).catch((cause) =>
        console.error(`[progress] background push to ${label} failed:`, cause),
      ),
    );
  }

  revalidatePath(`/entry/${entryId}`);
  revalidatePath("/library");
  return { ok: true, message: "Saved." };
}

/** Sends a row's unsynced local progress to the sites: writeProgress, empty. */
export async function pushProgress(
  supabase: SupabaseClient<Database>,
  userId: string,
  entryId: number,
): Promise<ProgressState> {
  const entry = await loadEntry(supabase, userId, entryId);
  if (!entry) return { ok: false, error: "That title isn't in your library." };
  if (entry.pending_sync_at) return writeProgress(supabase, userId, { entryId });

  // MyAnimeList has it; only an earlier AniList mirror failed. Retry that
  // alone, from the row as it stands, with no MyAnimeList call.
  if (entry.anilist_pending_at && entry.sync_to_anilist) {
    const outcome = await mirrorToAniList(userId, entry.media_titles, {
      status: entry.list_status as (typeof MAL_LIST_STATUSES)[number],
      num_chapters_read: entry.num_chapters_read,
      num_volumes_read: entry.num_volumes_read,
      score: entry.score,
      is_rereading: entry.is_rereading,
    });
    await markAniListMirror(supabase, entryId, outcome);
    if (outcome === "needs_reauth") {
      return {
        ok: false,
        needsReauth: true,
        reconnect: "/api/anilist/connect",
        error: "Your AniList connection expired. Please reconnect.",
      };
    }
    if (outcome === "failed") {
      return { ok: false, error: "AniList didn't take that change. It will sync later." };
    }
  }
  return { ok: true, message: "Already synced." };
}

/**
 * Pushes every title with unsynced progress: the library's and Settings'
 * "Sync changes". One at a time, as bulk edit writes, and stops at an expired
 * connection or a rate limit, since every later push would fail the same way.
 * What was pushed stays pushed; the rest stay pending for the next run.
 */
export async function pushAllPending(
  supabase: SupabaseClient<Database>,
  userId: string,
): Promise<ProgressState> {
  const { data, error } = await supabase
    .from("user_entries")
    .select("id")
    .eq("user_id", userId)
    .is("archived_at", null)
    .or("pending_sync_at.not.is.null,anilist_pending_at.not.is.null");

  if (error) return { ok: false, error: "Your changes couldn't be synced." };

  const ids = (data ?? []).map((row) => row.id);
  let pushed = 0;
  let lastError: string | null = null;
  for (const id of ids) {
    const state = await pushProgress(supabase, userId, id);
    if (state?.ok) {
      pushed++;
      continue;
    }
    lastError = state?.error ?? "Your changes couldn't be synced.";
    if (state?.needsReauth || state?.rateLimited) {
      return { ...state, error: `Synced ${pushed} of ${ids.length}. ${lastError}` };
    }
  }

  if (lastError) {
    return { ok: false, error: `Synced ${pushed} of ${ids.length}. ${lastError}` };
  }
  return {
    ok: true,
    message:
      ids.length === 0
        ? "Everything is already synced."
        : `Synced ${ids.length} ${ids.length === 1 ? "title" : "titles"}.`,
  };
}

/**
 * The entry, with an explicit ownership check. RLS already scopes this query,
 * but the updates that follow run against a specific id, and the check keeps
 * that safe even if this ever moves to an admin client.
 */
async function loadEntry(
  supabase: SupabaseClient<Database>,
  userId: string,
  entryId: number,
) {
  const { data: entry, error } = await supabase
    .from("user_entries")
    .select(
      "id, user_id, list_status, num_chapters_read, num_volumes_read, score, is_rereading, pending_sync_at, anilist_pending_at, sync_to_mal, sync_to_anilist, media_titles!inner (id, mal_media_id, anilist_media_id, num_chapters)",
    )
    .eq("id", entryId)
    .maybeSingle();

  if (error || !entry || entry.user_id !== userId) return null;
  return entry;
}

type Patch = {
  num_chapters_read?: number;
  status?: (typeof MAL_LIST_STATUSES)[number];
  score?: number;
};

/** The fields a request sets, plus "completed" when it reaches the last chapter. */
export function buildPatch(
  entry: { num_chapters_read: number; media_titles: { num_chapters: number | null } },
  { numChaptersRead, listStatus, score, total, increment }: Omit<ProgressInput, "entryId">,
): Patch {
  const totalChapters = Math.max(entry.media_titles.num_chapters ?? 0, total || 0);
  const patch: Patch = {};

  if (numChaptersRead !== "" && numChaptersRead !== undefined) {
    patch.num_chapters_read = numChaptersRead;
  } else if (increment) {
    // From the stored count, never the sender's: see patchSchema. Clamped
    // to the total like the editor's own box, and never below zero.
    const next = Math.max(0, entry.num_chapters_read + increment);
    patch.num_chapters_read = totalChapters > 0 ? Math.min(next, totalChapters) : next;
  }
  if (listStatus) patch.status = listStatus;
  if (score !== "" && score !== undefined) patch.score = score;

  // Finishing the last chapter almost always means "completed" — send it in
  // the same request rather than making the user set it separately.
  if (
    patch.num_chapters_read !== undefined &&
    totalChapters > 0 &&
    patch.num_chapters_read >= totalChapters &&
    !patch.status
  ) {
    patch.status = "completed";
  }

  return patch;
}

/** A patch as user_entries columns. */
function localFields(patch: Patch) {
  return {
    ...(patch.status ? { list_status: patch.status } : {}),
    ...(patch.num_chapters_read !== undefined
      ? { num_chapters_read: patch.num_chapters_read }
      : {}),
    ...(patch.score !== undefined ? { score: patch.score } : {}),
  };
}

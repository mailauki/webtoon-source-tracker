import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { enforceRemovalRules } from "@/lib/entries/removal-rules";
import { pushAllPending } from "@/lib/progress/save-progress";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/types";
import { describeSyncError } from "./errors";
import { progressSlice, type ProgressReporter, type SyncProgress } from "./progress";
import { syncAniListList } from "./sync-anilist";
import { syncMalList, type SyncResult } from "./sync-list";

export type RefreshResult =
  | { ok: true; message: string }
  | { ok: false; error: string; needsReauth?: boolean };

/** One line of the library-refresh stream (newline-delimited JSON). */
export type RefreshEvent =
  | ({ type: "progress" } & SyncProgress)
  | { type: "done"; message: string }
  | { type: "error"; error: string; needsReauth?: boolean };

/** Where removal rules start on the bar; the pulls share everything before. */
const RULES_AT = 0.88;
/** Where the push of edits made here starts. */
const PUSH_AT = 0.94;

/**
 * Refresh library: brings the signed-in user's library up to date from every
 * site they have connected. Reads from MyAnimeList and AniList; never writes
 * to them.
 *
 * One action rather than one per site: "refresh my library" is the user's
 * whole intent, and making them choose a provider would be asking them to
 * care about a split the app is supposed to hide. Whichever sites are
 * connected are the ones that run; a disconnected site is simply skipped.
 *
 * The two halves are independent on purpose. MyAnimeList failing must not stop
 * the AniList pull — they answer for different titles, and an outage at one
 * site is not a reason to leave the other's additions out of the library.
 *
 * `onProgress` drives the bar under the Refresh button. Each pull reports its
 * own 0–1, placed on the whole by how many sites are connected, so a library
 * linked to one site does not sit at half for the missing other.
 */
type RefreshOptions = {
  force?: boolean;
  onProgress?: ProgressReporter;
  /** The user's own client, for the removal rules and the push. Defaults to the cookie session's. */
  supabase?: SupabaseClient<Database>;
};

/**
 * One sync at a time per user: the background run, a press, a pull and a
 * second tab all reach this, and two pulls racing each other's removal pass
 * is how titles get archived by mistake. The lease lives in the database
 * (migration 20261228120000) because each request may land on a different
 * instance.
 */
export async function refreshLibrary(
  userId: string,
  options: RefreshOptions = {},
): Promise<RefreshResult> {
  const admin = createAdminClient();
  const { data: claimed, error } = await admin.rpc("claim_library_sync", { p_user_id: userId });
  // A lease that cannot be read fails open: the lock only stops two runs
  // racing, and a sync that never runs is the worse failure.
  if (error) console.error("[library-refresh] sync lock unavailable:", error.message);
  else if (claimed !== true) return { ok: true, message: "A sync is already running." };

  try {
    return await runRefresh(userId, options);
  } finally {
    await admin.rpc("release_library_sync", { p_user_id: userId });
  }
}

async function runRefresh(
  userId: string,
  options: RefreshOptions,
): Promise<RefreshResult> {
  const { force = false, onProgress } = options;

  // Only to divide the bar between the sites. The pulls check their own
  // connection again, and stay the authority on whether they run.
  let malShare = 0.5;
  if (onProgress) {
    const admin = createAdminClient();
    const [{ data: mal }, { data: anilist }] = await Promise.all([
      admin.from("mal_connections").select("status").eq("user_id", userId).maybeSingle(),
      admin.from("anilist_connections").select("status").eq("user_id", userId).maybeSingle(),
    ]);
    const malActive = mal?.status === "active";
    const anilistActive = anilist?.status === "active";
    malShare = malActive && anilistActive ? 0.6 : malActive ? 1 : 0;
    onProgress("Starting", 0);
  }

  // --- MyAnimeList ---------------------------------------------------------
  let mal: SyncResult | null = null;
  let malError: { message: string; needsReauth?: boolean } | null = null;

  try {
    mal = await syncMalList(userId, {
      force,
      onProgress: progressSlice(onProgress, 0, RULES_AT * malShare),
    });
  } catch (cause) {
    const failure = describeSyncError(cause, "MyAnimeList", "pull");
    malError = { message: failure.error, needsReauth: failure.needsReauth };
  }

  // --- AniList -------------------------------------------------------------
  let anilistAdded = 0;
  let anilistUpdated = 0;
  let anilistPulled = false;
  let anilistError: string | null = null;

  try {
    const anilist = await syncAniListList(userId, {
      force,
      onProgress: progressSlice(onProgress, RULES_AT * malShare, RULES_AT),
    });
    anilistAdded = anilist.entriesAdded;
    anilistUpdated = anilist.entriesUpdated;
    anilistPulled = !anilist.skipped;
  } catch (cause) {
    anilistError = describeSyncError(cause, "AniList", "pull").error;
  }

  // After both pulls, so titles either site just brought in, statuses that
  // changed there and genres the sync added are all checked against the
  // user's removal rules. A failure here must not hide what the sync did.
  onProgress?.("Applying your removal rules", RULES_AT);
  const supabase = options.supabase ?? (await createClient());
  const rules = await enforceRemovalRules(supabase, userId).catch(() => null);

  // Then out: edits made here that have not reached the sites yet (a
  // background push that failed, an edit made offline, an AniList edit the
  // pull just took for MyAnimeList). After the pull, so an edit superseded by
  // a newer one on a site was already dropped rather than pushed over it.
  onProgress?.("Sending your changes", PUSH_AT);
  const pending = await supabase
    .from("user_entries")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .is("archived_at", null)
    .or("pending_sync_at.not.is.null,anilist_pending_at.not.is.null");
  const toPush = pending.count ?? 0;
  const pushed = toPush > 0 ? await pushAllPending(supabase, userId) : null;

  // MyAnimeList down with nothing from AniList is a failure. One side down
  // while the other pulled still moved the library forward, so it reports
  // what happened rather than discarding the work.
  if (malError && !anilistPulled) {
    return {
      ok: false,
      error: malError.message,
      needsReauth: malError.needsReauth,
    };
  }

  return {
    ok: true,
    message: describeRefresh({
      mal,
      anilistAdded,
      anilistUpdated,
      pushed: pushed?.ok ? toPush : 0,
      pushFailed: pushed?.ok === false ? pushed.error : null,
      rulesRemoved: rules?.removed ?? 0,
      malFailed: malError !== null,
      malExpired: malError?.needsReauth === true,
      anilistFailed: anilistError !== null,
    }),
  };
}

/** The sentence the toast shows after a refresh that did not fail outright. */
export function describeRefresh(run: {
  mal: Pick<SyncResult, "skipped" | "entries" | "removed"> | null;
  anilistAdded: number;
  anilistUpdated?: number;
  /** Edits made here that went out to the sites. */
  pushed?: number;
  /** Why the push stopped, when it did. */
  pushFailed?: string | null;
  rulesRemoved: number;
  malFailed: boolean;
  malExpired?: boolean;
  anilistFailed: boolean;
}): string {
  const parts: string[] = [];

  if (run.mal && !run.mal.skipped) {
    parts.push(`${run.mal.entries} titles synced`);
    if (run.mal.removed > 0) parts.push(`${run.mal.removed} removed`);
  }
  if (run.anilistAdded > 0) parts.push(`${run.anilistAdded} added from AniList`);
  if (run.anilistUpdated) parts.push(`${run.anilistUpdated} updated from AniList`);
  if (run.pushed) parts.push(`${run.pushed} ${run.pushed === 1 ? "change" : "changes"} sent`);
  if (run.rulesRemoved > 0) parts.push(`${run.rulesRemoved} removed by your rules`);

  // Everything connected was already fresh, and nothing failed.
  if (parts.length === 0 && !run.malFailed && !run.anilistFailed && !run.pushFailed) {
    return "Already up to date.";
  }

  if (run.malExpired) parts.push("your MyAnimeList connection expired");
  else if (run.malFailed) parts.push("MyAnimeList could not be reached");
  if (run.anilistFailed) parts.push("AniList could not be reached");

  const sentence = parts.length > 0 ? parts.join(", ") + "." : "";
  return run.pushFailed ? `${sentence} ${run.pushFailed}`.trim() : sentence;
}

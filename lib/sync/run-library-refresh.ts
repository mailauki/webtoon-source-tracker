import { toast } from "sonner";

import type { ProgressReporter } from "./progress";
import { readSyncEvents } from "./read-sync-events";
import type { RefreshEvent } from "./refresh-library";

export type RefreshOutcome =
  | { ok: true; message: string }
  | { ok: false; error: string; needsReauth?: boolean };

// The run in flight, shared: the library's background sync, the Settings
// button and pull-to-refresh all land here, and a second caller joins the
// first run rather than starting another (the server would refuse it anyway).
let inFlight: Promise<RefreshOutcome> | null = null;

/**
 * Syncs the library: brings changes in from MyAnimeList and AniList, then
 * sends out edits made here that have not reached them. Streams progress from
 * /api/library-refresh to `onProgress`. Never throws; what happened is the
 * returned outcome, for the caller to show (see toastOutcome) or not.
 *
 * `auto` is the background run: it keeps the server's staleness gate and only
 * reads what changed since the last sync.
 */
export function runLibraryRefresh({
  auto = false,
  onProgress,
}: { auto?: boolean; onProgress?: ProgressReporter } = {}): Promise<RefreshOutcome> {
  inFlight ??= run(auto, onProgress).finally(() => {
    inFlight = null;
  });
  return inFlight;
}

async function run(auto: boolean, onProgress?: ProgressReporter): Promise<RefreshOutcome> {
  let outcome: RefreshOutcome | null = null;
  try {
    const response = await fetch("/api/library-refresh", {
      method: "POST",
      ...(auto
        ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify({ auto: true }) }
        : {}),
    });

    if (!response.ok || !response.body) {
      const body = (await response.json().catch(() => null)) as { error?: string } | null;
      return { ok: false, error: body?.error ?? "The sync could not start. Please try again." };
    }

    await readSyncEvents<RefreshEvent>(response.body, (event) => {
      if (event.type === "progress") onProgress?.(event.step, event.value);
      else if (event.type === "done") outcome = { ok: true, message: event.message };
      else outcome = { ok: false, error: event.error, needsReauth: event.needsReauth };
    });

    // The stream closed without a last word: the server ran out of time.
    // What was pulled stays pulled, and the next sync carries on.
    return (
      outcome ?? {
        ok: false,
        error: "The sync was cut off before it finished. Run it again to continue.",
      }
    );
  } catch {
    return (
      outcome ?? {
        ok: false,
        error: "The connection dropped during the sync. Run it again to continue.",
      }
    );
  }
}

/** Shows a sync's outcome: a toast, with Reconnect when a connection expired. */
export function toastOutcome(outcome: RefreshOutcome) {
  if (outcome.ok) return void toast.success(outcome.message);
  if (!outcome.needsReauth) return void toast.error(outcome.error);
  toast.error(outcome.error, {
    action: {
      label: "Reconnect",
      // A full page load: the route redirects on to MyAnimeList.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      onClick: () => window.location.assign("/api/mal/connect"),
    },
  });
}

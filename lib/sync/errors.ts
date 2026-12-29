import { AniListApiError, AniListAuthError, AniListRateLimitError } from "@/lib/anilist/errors";
import { MalApiError, MalAuthError, MalRateLimitError } from "@/lib/mal/errors";

export type Site = "MyAnimeList" | "AniList";

export type SyncError = {
  error: string;
  needsReauth?: boolean;
  /** Where to reconnect the expired site, set with needsReauth. */
  reconnect?: string;
  rateLimited?: boolean;
};

const RECONNECT: Record<Site, string> = {
  MyAnimeList: "/api/mal/connect",
  AniList: "/api/anilist/connect",
};

/**
 * One sentence for any failure talking to a site, in the reader's words.
 *
 * The raw cause is logged, never shown: an API's own error text ("request
 * failed (400): invalid field") means nothing to a reader and used to reach
 * them verbatim. Every caller that writes or pulls goes through this, so the
 * same failure reads the same way wherever it surfaces.
 */
export function describeSyncError(
  cause: unknown,
  site: Site,
  /** A save the user made, or a pull of their list: only the wording differs. */
  during: "save" | "pull" = "save",
): SyncError {
  const later = during === "save" ? " Your change is saved and will sync later." : "";
  if (cause instanceof MalAuthError || cause instanceof AniListAuthError) {
    return {
      error: `Your ${site} connection expired. Please reconnect.`,
      needsReauth: true,
      reconnect: RECONNECT[site],
    };
  }

  console.error(`[sync] ${site} failed:`, cause);

  if (cause instanceof MalRateLimitError || cause instanceof AniListRateLimitError) {
    return {
      error:
        during === "save"
          ? `${site} is busy. Your change is saved and will sync shortly.`
          : `${site} is rate limiting us. Try again in a few minutes.`,
      rateLimited: true,
    };
  }

  const status =
    cause instanceof MalApiError || cause instanceof AniListApiError ? cause.status : null;
  // A thrown fetch (TypeError), a 5xx, or a status-less failure: the site,
  // not the change, is the problem.
  if (status === null || status === 0 || status >= 500) {
    return { error: `Couldn't reach ${site}.${later}` };
  }
  return {
    error: during === "save" ? `${site} didn't accept that change.` : `${site} refused the request.`,
  };
}

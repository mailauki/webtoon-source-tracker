const DEFAULT_STALE_MINUTES = 60;

export function staleMinutes(): number {
  const raw = Number(process.env.SYNC_STALE_MINUTES);
  return Number.isFinite(raw) && raw > 0 ? raw : DEFAULT_STALE_MINUTES;
}

/** True when a sync is due (never synced counts as stale). */
export function isStale(
  lastSyncedAt: string | null,
  thresholdMinutes = staleMinutes(),
): boolean {
  if (!lastSyncedAt) return true;

  const elapsedMs = Date.now() - new Date(lastSyncedAt).getTime();
  return elapsedMs > thresholdMinutes * 60_000;
}

/** "3 hours ago" / "just now", for the Refresh library button. */
export function formatLastSynced(lastSyncedAt: string | null): string {
  if (!lastSyncedAt) return "Never synced";

  const elapsedMs = Date.now() - new Date(lastSyncedAt).getTime();
  const minutes = Math.floor(elapsedMs / 60_000);

  if (minutes < 1) return "Synced just now";
  if (minutes < 60) return `Synced ${minutes}m ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `Synced ${hours}h ago`;

  const days = Math.floor(hours / 24);
  return `Synced ${days}d ago`;
}

/**
 * The sync button's label and due-dot, from the last-synced time of every
 * linked site: the oldest decides, and a site never synced is oldest of all.
 */
export function syncSummary(syncedAts: (string | null)[]): {
  lastSyncedLabel: string;
  stale: boolean;
} {
  const oldest = syncedAts.includes(null) ? null : ([...syncedAts].sort()[0] ?? null);
  return {
    lastSyncedLabel: formatLastSynced(oldest),
    stale: syncedAts.some((at) => isStale(at)),
  };
}

/**
 * When the next background refresh is due, as epoch milliseconds.
 *
 * Takes the last-synced time of every site that can actually be pulled from
 * (connected and active). The earliest of them to go stale decides, because
 * one refresh pulls from them all; a site that has never synced is due now.
 * Null when there is nothing to pull from, so nothing is ever due.
 */
export function nextRefreshDue(
  syncedAts: (string | null)[],
  thresholdMinutes = staleMinutes(),
): number | null {
  if (syncedAts.length === 0) return null;
  if (syncedAts.includes(null)) return 0;

  const earliest = Math.min(
    ...syncedAts.map((at) => new Date(at as string).getTime()),
  );
  return earliest + thresholdMinutes * 60_000;
}

/** How long a background push gets before its edit counts as stuck. */
const PUSH_GRACE_MS = 60_000;

/**
 * Titles whose edits have not reached the sites: what "Retry sync" counts.
 *
 * An edit pushes itself in the background a moment after it is saved, so a
 * freshly pending row is on its way, not stuck — counting it would flash the
 * button after every +1. A failed AniList mirror counts at once.
 */
export function countUnsynced(
  rows: { pending_sync_at: string | null; anilist_pending_at?: string | null }[],
  now = Date.now(),
): number {
  return rows.filter(
    (r) =>
      Boolean(r.anilist_pending_at) ||
      (!!r.pending_sync_at && now - new Date(r.pending_sync_at).getTime() > PUSH_GRACE_MS),
  ).length;
}

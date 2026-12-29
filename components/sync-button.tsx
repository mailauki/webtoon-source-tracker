"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Link } from "konsta/react";
import { Loader2, RefreshCw } from "lucide-react";

import { SyncProgressBar } from "@/components/sync-progress";
import { Button } from "@/components/ui/button";
import type { SyncProgress } from "@/lib/sync/progress";
import { runLibraryRefresh, toastOutcome } from "@/lib/sync/run-library-refresh";
import { useIsOffline } from "@/lib/hooks/use-is-offline";

/**
 * Sync now: brings changes made on MyAnimeList and AniList in, then sends out
 * the progress edits made here that have not reached them yet. Copying a
 * whole library from one site to the other is a separate action on /settings
 * ("Copy between sites"), behind a confirmation.
 *
 * Deliberately quiet at rest: a ghost button that reads as the shelf's
 * last-synced time, with a dot when a refresh is due, so it sits beside the
 * title instead of competing with the covers. While it runs it shows the same
 * progress bar as Copy between sites, fed by /api/library-refresh as the
 * pulls move; what the run did arrives as a toast.
 *
 * It also refreshes on its own once `dueAt` has passed: on opening the
 * library, on coming back to the tab, and when a tab left open reaches it.
 * Those runs are quiet — the button spins, but there is no progress bar and no
 * toast, since the user did not ask and the shelf updating says enough. A run
 * that fails leaves the dot up and is not retried until the page is opened
 * again, so a site that is down is not asked over and over. Writing out to the
 * sites ("Copy between sites") is never automatic: it can overwrite an
 * account the app does not own, so it stays behind its confirmation.
 */
export function SyncButton({
  lastSyncedLabel,
  stale,
  dueAt = null,
  hidden = false,
  compact = false,
}: {
  lastSyncedLabel: string;
  stale: boolean;
  /** Epoch ms after which a refresh runs by itself; null never. */
  dueAt?: number | null;
  /** Only the background refresh, with no button: see AutoRefresh. */
  hidden?: boolean;
  /**
   * An icon for a navbar, as the library draws it: the last-synced time moves
   * into its label, and a pressed run reports by toast with no bar.
   */
  compact?: boolean;
}) {
  const router = useRouter();
  // Nothing to pull from while offline; the auto-run waits for "online".
  const offline = useIsOffline();
  const [progress, setProgress] = useState<SyncProgress | null>(null);
  // Only a press shows the bar; a background run just spins the icon.
  const [quiet, setQuiet] = useState(false);
  const running = useRef(false);
  // The due time already tried in the background, so a failed run is not
  // repeated on every tab switch. A successful one moves `dueAt` on.
  const attempted = useRef<number | null>(null);
  const pending = progress !== null;

  async function run(auto = false) {
    // A ref, not `pending`: a double click lands before the state update does.
    if (running.current) return;
    running.current = true;
    setQuiet(auto);
    setProgress({ step: "Starting", value: 0 });

    const outcome = await runLibraryRefresh({
      auto,
      onProgress: (step, value) => setProgress({ step, value }),
    });
    // A background run fails quietly: the dot stays up, and nothing is retried
    // until the page is opened again.
    if (!auto) toastOutcome(outcome);

    running.current = false;
    setProgress(null);
    // Picks up the new shelf, the last-synced time, and any connection that
    // expired mid-run.
    router.refresh();
  }

  const refreshInBackground = useEffectEvent(() => {
    if (dueAt === null || Date.now() <= dueAt) return;
    if (document.visibilityState !== "visible" || !navigator.onLine) return;
    if (attempted.current === dueAt) return;
    attempted.current = dueAt;
    void run(true);
  });

  useEffect(() => {
    if (dueAt === null) return;

    // Effect events are called, never handed on, so the listeners wrap it.
    const wake = () => refreshInBackground();
    wake();
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("online", wake);
    // A tab left open on the library comes due too. Capped at setTimeout's
    // limit (about 24 days); a page open that long gets a fresh dueAt anyway.
    const timer = window.setTimeout(
      wake,
      Math.min(Math.max(0, dueAt - Date.now()) + 1_000, 2_147_483_647),
    );

    return () => {
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("online", wake);
      window.clearTimeout(timer);
    };
  }, [dueAt]);

  if (hidden) return null;

  const label = `Sync now. ${lastSyncedLabel}${stale ? ", due for a refresh" : ""}.`;
  const icon = pending ? (
    <Loader2 aria-hidden className={compact ? "size-5 animate-spin" : "size-4 animate-spin"} />
  ) : (
    <span className="relative">
      <RefreshCw aria-hidden className={compact ? "size-5" : "size-4"} />
      {stale ? (
        <span
          aria-hidden
          className="absolute -top-0.5 -right-0.5 size-2 rounded-full bg-primary ring-2 ring-background"
        />
      ) : null}
    </span>
  );

  if (compact) {
    return (
      <Link
        component="button"
        type="button"
        iconOnly
        // Konsta types Link's props as an anchor's; linkProps reaches the
        // button all the same.
        linkProps={{ disabled: pending || offline, title: lastSyncedLabel }}
        onClick={() => void run()}
        aria-label={label}
        className="disabled:opacity-50"
      >
        {icon}
      </Link>
    );
  }

  return (
    <div className="grid justify-items-end gap-2">
      <Button
        type="button"
        size="sm"
        variant="ghost"
        disabled={pending || offline}
        onClick={() => void run()}
        aria-label={label}
        title="Sync with MyAnimeList and AniList"
        className="rounded-full font-normal text-muted-foreground"
      >
        <span data-icon="inline-start">{icon}</span>
        {pending ? "Syncing…" : lastSyncedLabel}
      </Button>

      {progress && !quiet ? (
        <SyncProgressBar
          label="Sync progress"
          progress={progress}
          className="w-64 max-w-full"
        />
      ) : null}
    </div>
  );
}



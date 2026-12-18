"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Link } from "konsta/react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { syncAllProgress } from "@/app/actions/progress";

/**
 * Sends every title's unsynced progress to MyAnimeList and AniList.
 *
 * Edits on the entry page, the library cards and bulk edit save to the
 * library only; this is the one action that writes them out, so it is never
 * run in the background — the library's own refresh only ever reads.
 * Rendered only while something is waiting, by the library's navbar and by
 * Settings' sync section.
 */
export function SyncChangesButton({ count }: { count: number }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <Link
      component="button"
      type="button"
      // Konsta types Link's props as an anchor's; linkProps reaches the
      // button all the same.
      linkProps={{ disabled: pending }}
      onClick={() =>
        startTransition(async () => {
          const result = await syncAllProgress();
          if (result?.ok) toast.success(result.message);
          else if (result) {
            // An expired site gets its way back on the toast itself, as the
            // entry page's error carries a Reconnect link.
            const reconnect = result.reconnect;
            toast.error(result.error, {
              action: reconnect
                ? { label: "Reconnect", onClick: () => window.location.assign(reconnect) }
                : undefined,
            });
          }
          router.refresh();
        })
      }
      className="gap-1.5 disabled:opacity-50"
    >
      {pending ? <Loader2 aria-hidden className="size-4 animate-spin" /> : null}
      {pending ? "Syncing…" : `Sync ${count} ${count === 1 ? "change" : "changes"}`}
    </Link>
  );
}

"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Link } from "konsta/react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { syncAllProgress } from "@/app/actions/progress";

/**
 * Retries the edits whose background push did not reach MyAnimeList or
 * AniList: a site that was down, a rate limit, an expired connection.
 *
 * Every edit pushes itself a moment after it is saved, and every sync sends
 * what is left, so this is the failure path rather than the way edits go out.
 * Rendered only while something is stuck (see countUnsynced), by the
 * library's navbar and by Settings' sync section.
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
      {pending ? "Syncing…" : `Retry sync (${count})`}
    </Link>
  );
}

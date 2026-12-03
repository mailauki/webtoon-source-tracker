"use client";

import { useTransition } from "react";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";

import { refreshEntryDetails } from "@/app/actions/live-details";
import { cn } from "@/lib/utils";

/**
 * Asks MyAnimeList and AniList for this title's details now, instead of
 * waiting for the stored copy to turn a day old.
 */
export function RefreshDetailsButton({
  entryId,
  label,
}: {
  entryId: number;
  /** "Updated 3h ago", for the stored copy's age. */
  label: string;
}) {
  const [pending, startTransition] = useTransition();

  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const { ok } = await refreshEntryDetails(entryId);
          if (!ok) toast.error("Couldn't reach MyAnimeList or AniList. Try again later.");
        })
      }
      className="inline-flex min-h-11 items-center gap-1.5 text-[15px] text-primary disabled:opacity-60"
    >
      <RefreshCw aria-hidden className={cn("size-4", pending && "animate-spin")} />
      {label}
    </button>
  );
}

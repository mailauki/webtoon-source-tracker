"use client";

import { useActionState, useEffect, useRef } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import type { EntryDetail } from "@/lib/data/entries";
import type { ProgressState } from "@/lib/progress/save-progress";
import { syncTargets } from "@/lib/data/sync-targets";
import { useIsOffline } from "@/lib/hooks/use-is-offline";
import { overlay, saveProgressEdit, useOutbox } from "@/lib/progress/outbox";

/** The header's one-tap +1, saved to the library like the Details stepper. */
export function MarkReadButton({ entry }: { entry: EntryDetail }) {
  const { nowhereToSave } = syncTargets(entry);
  const total = entry.media_titles.num_chapters;
  // With any +1s made offline and not saved yet, so the label counts on.
  const read = overlay(entry, useOutbox(), total).num_chapters_read;
  const finished = total !== null && total > 0 && read >= total;
  const offline = useIsOffline();

  const [state, action, pending] = useActionState<ProgressState, FormData>(
    (_prev, formData) => saveProgressEdit(formData, offline),
    null,
  );
  const reported = useRef<ProgressState>(null);
  useEffect(() => {
    if (state?.ok === false && reported.current !== state) {
      reported.current = state;
      toast.error(state.error);
    }
  }, [state]);

  return (
    <form action={action}>
      <input type="hidden" name="entry_id" value={entry.id} />
      {/* Relative: see `increment` in lib/progress/save-progress.ts. */}
      <input type="hidden" name="increment" value={1} />
      {total ? <input type="hidden" name="total" value={total} /> : null}
      <Button
        type="submit"
        variant="secondary"
        disabled={pending || nowhereToSave || finished}
        className="h-11 w-full rounded-[10px] px-5 text-[17px] font-normal sm:w-auto"
      >
        {pending ? <Loader2 aria-hidden className="animate-spin" /> : null}
        Mark chapter {read + 1} as read
      </Button>
    </form>
  );
}

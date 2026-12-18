"use client";

import { useActionState, useEffect, useRef } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { saveProgressLocally } from "@/app/actions/progress";
import { Button } from "@/components/ui/button";
import type { EntryDetail } from "@/lib/data/entries";
import type { ProgressState } from "@/lib/progress/save-progress";
import { syncTargets } from "@/lib/data/sync-targets";

/** The header's one-tap +1, saved to the library like the Details stepper. */
export function MarkReadButton({ entry }: { entry: EntryDetail }) {
  const { nowhereToSave } = syncTargets(entry);
  const total = entry.media_titles.num_chapters;
  const read = entry.num_chapters_read;
  const finished = total !== null && total > 0 && read >= total;

  const [state, action, pending] = useActionState<ProgressState, FormData>(
    saveProgressLocally,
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
      <input type="hidden" name="num_chapters_read" value={read + 1} />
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

"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { List, ListButton } from "konsta/react";
import { toast } from "sonner";

import {
  removeEntry,
  restoreEntry,
  stopSyncing,
  type RemoveEntryState,
} from "@/app/actions/remove-entry";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Section } from "@/components/list-section";

/**
 * Removing a title, from the library and/or from the sites it came from.
 *
 * Three separate choices rather than one button, because they differ in how
 * reversible they are. Removing from the library archives the row — the
 * hand-entered sources survive and it can be restored — while removing from
 * MyAnimeList or AniList is a real delete on a list this app does not own.
 * Only the reversible one is on by default.
 *
 * The dialog says which of the two sites actually has this title, since the
 * answer differs per row now that the catalog holds AniList-only entries.
 *
 * Beside removing, each site the title is on and still syncing to gets a
 * "Stop syncing" row: it keeps the title on that list and only stops progress
 * travelling there. No confirmation, because nothing is deleted anywhere.
 */
export function EntryRemove({
  entryId,
  title,
  onMal,
  onAniList,
  syncToMal,
  syncToAniList,
  archived,
}: {
  entryId: number;
  title: string;
  onMal: boolean;
  onAniList: boolean;
  syncToMal: boolean;
  syncToAniList: boolean;
  archived: boolean;
}) {
  const [state, action, pending] = useActionState<RemoveEntryState, FormData>(
    removeEntry,
    null,
  );
  const [restoreState, restoreAction, restoring] = useActionState<
    RemoveEntryState,
    FormData
  >(restoreEntry, null);
  const [stopState, stopAction, stopping] = useActionState<
    RemoveEntryState,
    FormData
  >(stopSyncing, null);
  const [confirming, setConfirming] = useState(false);
  const restoreFormId = useId();
  const stopFormId = useId();
  useResultToast(state);
  useResultToast(restoreState);
  useResultToast(stopState);

  if (archived) {
    return (
      <Section
        title="Removed"
        description="You removed this title. Its sources are still saved."
      >
        {/* Outside the list, which can only hold rows; the row's button joins
            it through `form`. */}
        <form id={restoreFormId} action={restoreAction} hidden>
          <input type="hidden" name="entry_id" value={entryId} />
        </form>
        <List strong inset>
          <ListButton
            type="submit"
            linkProps={{ form: restoreFormId, disabled: restoring }}
            className={restoring ? "pointer-events-none opacity-40" : undefined}
          >
            {restoring ? (
              <Loader2 aria-hidden className="me-2 size-4 animate-spin" />
            ) : null}
            Put it back
          </ListButton>
        </List>
      </Section>
    );
  }

  return (
    <AlertDialog open={confirming} onOpenChange={setConfirming}>
      <Section title="Remove">
        {/* Outside the list, which can only hold rows. Each stop row submits
            it with its own `site`, as the submitter's name and value. */}
        <form id={stopFormId} action={stopAction} hidden>
          <input type="hidden" name="entry_id" value={entryId} />
        </form>
        <List strong inset dividers>
          <ListButton
            className={rowClass}
            colors={{ textIos: "text-destructive" }}
            linkProps={{ type: "button", onClick: () => setConfirming(true) }}
          >
            Remove from library
          </ListButton>
          {onMal && syncToMal ? (
            <ListButton
              className={rowClass}
              colors={{ textIos: "text-destructive" }}
              linkProps={{ form: stopFormId, name: "site", value: "mal", disabled: stopping }}
            >
              Stop syncing with MyAnimeList
            </ListButton>
          ) : null}
          {onAniList && syncToAniList ? (
            <ListButton
              className={rowClass}
              colors={{ textIos: "text-destructive" }}
              linkProps={{ form: stopFormId, name: "site", value: "anilist", disabled: stopping }}
            >
              Stop syncing with AniList
            </ListButton>
          ) : null}
        </List>
      </Section>

      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Remove {title}?</AlertDialogTitle>
          <AlertDialogDescription>
            Choose where to remove it from. Taking it out of your library keeps
            the sources you saved and can be undone; removing it from a site
            cannot.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <form action={action} className="grid gap-3">
          <input type="hidden" name="entry_id" value={entryId} />

          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              name="from_library"
              defaultChecked
              className="mt-0.5 size-4 accent-brand"
            />
            <span>
              From my library
              <span className="block text-xs text-muted-foreground">
                Hides it here. Sources are kept and it can be restored.
              </span>
            </span>
          </label>

          {onMal ? (
            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                name="from_mal"
                className="mt-0.5 size-4 accent-alert"
              />
              <span>
                From MyAnimeList
                <span className="block text-xs text-muted-foreground">
                  Deletes it from your MyAnimeList list. Can&rsquo;t be undone.
                </span>
              </span>
            </label>
          ) : null}

          {onAniList ? (
            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                name="from_anilist"
                className="mt-0.5 size-4 accent-alert"
              />
              <span>
                From AniList
                <span className="block text-xs text-muted-foreground">
                  Deletes it from your AniList list. Can&rsquo;t be undone.
                </span>
              </span>
            </label>
          ) : null}

          <AlertDialogFooter>
            <AlertDialogCancel type="button">Cancel</AlertDialogCancel>
            {/* AlertDialogAction closes the dialog on click; `asChild` keeps
                the real submit button inside the form so the action still
                runs. The result is reported by the toast rather than by the
                dialog staying open. */}
            <AlertDialogAction asChild>
              {/* Exactly one child: Radix's asChild clones it, and more than
                  one would throw. The spinner lives inside the button. */}
              <button
                type="submit"
                disabled={pending}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-pill bg-alert px-4 text-sm font-bold text-white hover:bg-alert/90 disabled:opacity-50"
              >
                {pending ? (
                  <Loader2 aria-hidden className="size-4 animate-spin" />
                ) : null}
                Remove
              </button>
            </AlertDialogAction>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** Start-aligned, the way iOS lists its destructive actions. */
const rowClass = "[&>button]:justify-start";

/**
 * Toasts each action result once. `useActionState` keeps its result, so the
 * guard stops it toasting again on every later render.
 */
function useResultToast(state: RemoveEntryState) {
  const handled = useRef<RemoveEntryState>(null);

  useEffect(() => {
    if (!state || handled.current === state) return;
    handled.current = state;

    if (state.ok) toast.success(state.message);
    else toast.error(state.error);
  }, [state]);
}

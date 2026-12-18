"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useId, useRef } from "react";
import { Loader2 } from "lucide-react";
import { Block, Button, List, ListButton, ListItem } from "konsta/react";
import { toast } from "sonner";

import {
  addToCollection,
  removeFromCollection,
  type CollectionState,
} from "@/app/actions/collections";
import { nextLink, Section } from "@/components/list-section";
import {
  collectionMembership,
  type CollectionTarget,
} from "@/lib/data/collection-items";
import { useEditMode } from "./edit-mode";

/**
 * Which collections this title is in, with a way in and out of each.
 *
 * The third way to file a title, and the only one that can also unfile it. The
 * picker on a collection page builds one list deliberately; the card menu is a
 * shortcut for the title under the pointer; this is the whole picture for one
 * title, which is the view that makes removing sensible.
 *
 * One row per collection holding the title and, in the page's edit mode, a
 * Remove on each and a select listing the rest. The select answers "where could it go" without a
 * row for every collection the user has.
 *
 * No "new collection" button: the one on /discover navigates to the new
 * collection on success, which would throw away the entry page the reader is
 * on. Making a collection is a trip to /discover; this section files into
 * the ones that exist.
 */
export function EntryCollections({
  titleId,
  collections,
}: {
  titleId: number;
  collections: CollectionTarget[];
}) {
  // Remove and the add select show only in the page's edit mode.
  const { editing } = useEditMode();
  const membership = collectionMembership(collections, titleId);
  const inThem = membership.filter((m) => m.itemId !== null);
  const notIn = membership.filter((m) => m.itemId === null);

  return (
    // Anchor kept in step with #sources, so /entry/[id]#collections lands here.
    <Section
      id="collections"
      title="In collections"
      description={
        collections.length === 0
          ? "You haven't made any collections yet."
          : inThem.length === 0
            ? "Not in any of your collections."
            : `In ${inThem.length} of ${collections.length}.`
      }
    >
      {collections.length === 0 ? (
        <Block strong inset className="text-center text-sm text-muted-foreground">
          A collection is any grouping that makes sense to you — comfort
          rereads, titles to recommend, the ones you keep meaning to finish.{" "}
          <Link
            href="/discover#your-collections"
            className="underline hover:text-foreground"
          >
            Make one
          </Link>
          .
        </Block>
      ) : (
        <List strong inset dividers>
          {inThem.map((collection) => (
            <CollectionRow
              key={collection.itemId}
              collectionId={collection.id}
              name={collection.name}
              itemId={collection.itemId!}
              editing={editing}
            />
          ))}
          {editing && notIn.length > 0 ? (
            <AddToCollection titleId={titleId} collections={notIn} />
          ) : null}
          <ListButton
            href="/discover#your-collections"
            linkComponent={nextLink}
            className="[&>a]:justify-start"
          >
            Manage collections
          </ListButton>
        </List>
      )}
    </Section>
  );
}

/** A collection holding the title. Its row goes once the refresh lands. */
function CollectionRow({
  collectionId,
  name,
  itemId,
  editing,
}: {
  collectionId: number;
  name: string;
  itemId: number;
  editing: boolean;
}) {
  const router = useRouter();
  const [state, remove, removing] = useActionState<CollectionState, FormData>(
    removeFromCollection,
    null,
  );
  useSettled(state, router);

  return (
    <ListItem
      title={name}
      after={
        // The remove action keys on collection_items.id, not the title. Kept
        // mounted while a removal is in flight, so Done can't cut it short.
        editing || removing ? (
          <form action={remove}>
            <input type="hidden" name="collection_id" value={collectionId} />
            <input type="hidden" name="item_id" value={itemId} />
            <Button
              type="submit"
              clear
              small
              rounded
              inline
              disabled={removing}
              aria-label={`Remove from ${name}`}
              className="gap-1.5"
            >
              {removing ? <Loader2 aria-hidden className="size-3.5 animate-spin" /> : null}
              Remove
            </Button>
          </form>
        ) : undefined
      }
    />
  );
}

/**
 * The collections not holding the title, as a select that adds on pick.
 *
 * Always shows its placeholder: picking submits straight away, and the pick
 * then becomes a row of its own once the refresh lands.
 */
function AddToCollection({
  titleId,
  collections,
}: {
  titleId: number;
  collections: { id: number; name: string }[];
}) {
  const router = useRouter();
  const formId = useId();
  const [state, add, adding] = useActionState<CollectionState, FormData>(
    addToCollection,
    null,
  );
  useSettled(state, router);

  return (
    <>
      {/* Outside the list, which can only hold rows; the select joins it
          through `form`. */}
      <form id={formId} action={add} hidden>
        <input type="hidden" name="title_id" value={titleId} />
      </form>
      {/* `label` makes the row a <label>, which names its select. */}
      <ListItem
        label
        title="Add to collection"
        after={
          <span className="inline-flex items-center gap-2">
            {adding ? (
              <Loader2 aria-hidden className="size-4 animate-spin text-muted-foreground" />
            ) : null}
            <select
              form={formId}
              name="collection_id"
              value=""
              disabled={adding}
              onChange={(e) => e.currentTarget.form?.requestSubmit()}
              className="min-w-0 appearance-none rounded-md bg-transparent py-1 pl-2 text-right text-[17px] text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="" disabled>
                Choose…
              </option>
              {collections.map((collection) => (
                <option key={collection.id} value={collection.id}>
                  {collection.name}
                </option>
              ))}
            </select>
          </span>
        }
      />
    </>
  );
}

/**
 * Refreshes once when an action settles, and reports a failure.
 *
 * The guard matters: useActionState keeps its result for the life of the
 * component, so an unguarded effect re-fires on every following render — and
 * because it refreshes, that is a loop rather than a stray call.
 *
 * Success is "no error", not a truthy flag: these actions answer with
 * `{ message }` on success and `{ error }` on failure.
 */
function useSettled(
  state: CollectionState,
  router: ReturnType<typeof useRouter>,
) {
  const handled = useRef<CollectionState>(null);

  useEffect(() => {
    if (!state || handled.current === state) return;
    handled.current = state;

    if (state.error) {
      toast.error(state.error);
      return;
    }
    router.refresh();
  }, [state, router]);
}

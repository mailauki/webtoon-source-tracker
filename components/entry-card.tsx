"use client";

import { forwardRef, memo, useOptimistic, useState } from "react";
import { Check } from "lucide-react";
import { ListItem, Progressbar } from "konsta/react";

import { CoverImage } from "@/components/cover-image";
import { AddTitleButton } from "@/components/add-title-button";
import { RemoveFromCollectionButton } from "@/components/remove-from-collection-button";
import {
  CardControls,
  CardLink,
  InLibraryMark,
  MetaLine,
  SourceLine,
  StateBadges,
} from "@/components/entry-card-parts";
import {
  EntryCardMenu,
  type CardPatch,
  type SourceDialogRequest,
} from "@/components/entry-card-menu";
import EntryListItem from "@/components/entry-list-item";
import { EntrySourceDialog } from "@/components/entry-source-dialog";
import { EntryCardSheet } from "@/components/entry-card-sheet";
import { ContextMenu, ContextMenuTrigger } from "@/components/ui/context-menu";
import type { LibraryRow } from "@/lib/data/entries";
import { progressLabel, statusLabel } from "@/lib/data/entry-labels";
import { entryView, type EntryView } from "@/lib/data/entry-view";
import type { Source } from "@/lib/data/rank-sources";
import { cn } from "@/lib/utils";

/**
 * How one title is drawn.
 *
 * `grid` is the cover card, drawn here. `row` is the same vocabulary laid on
 * its side for a list, drawn by EntryListItem: a thumbnail at the leading
 * edge, the text in the middle, the controls trailing.
 */
export type EntryLayout = "grid" | "row";

/**
 * One title, from either side of the app, in either layout.
 *
 * This is the single card. It used to be three components — EntryCard for the
 * library grid, EntryRow for a list view that nothing rendered, and
 * CollectionCard for the discover and tag pages — which meant three cover
 * treatments and three sets of badges drifting apart one fix at a time.
 *
 * The two axes are independent, and keeping them that way is the point:
 *
 *   - `layout` is how it is drawn, and the caller decides (a grid or a list).
 *   - `view.entry` is what there is to draw, and the data decides. A title the
 *     viewer tracks has a status, progress and sources; a catalog title on a
 *     curated shelf has none of those and offers to be added instead.
 *
 * So a curated shelf gets row layout for free, and the library's list view
 * shows the same badges its cards do. See lib/data/entry-view.ts for the
 * normalisation both shapes go through.
 *
 * Every behaviour is identical across layouts — same entry link, same
 * read-through link, same right-click menu, same touch sheet, same dialog. A
 * row is a different shape for the same title, not a different set of things
 * you can do to it.
 */
/**
 * Memoized: the search page re-renders its results on every settled
 * keystroke, and a card whose row and props have not changed — most of them,
 * as a term narrows — has nothing new to draw. Its props are the page's own
 * stable rows and lists, so the comparison holds.
 */
export const EntryCard = memo(function EntryCard({
  entry,
  view: given,
  layout = "grid",
  catalog = [],
  removable,
  selection,
  isPro,
  anilistConnected,
}: {
  /**
   * A library row, for the shelf and the search page. Normalised here rather
   * than at each call site: those two callers have a `LibraryRow` in hand and
   * nothing else to say about it.
   */
  entry?: LibraryRow;
  /**
   * A pre-built view, for a caller whose data is not a library row — the
   * collection and tag pages, which have a catalog title and a maybe-entry
   * id. Exactly one of this and `entry` is passed.
   */
  view?: EntryView;
  layout?: EntryLayout;
  catalog?: Source[];
  /**
   * Turns the card into an editable one, for a collection the viewer owns.
   * Carries the ids rather than a callback: a Server Component renders these,
   * and a function prop across that boundary throws at runtime.
   */
  removable?: { collectionId: number; itemId: number };
  /**
   * The shelf's select mode. While set, the whole card is one toggle: the
   * link, the ⋯ and the right-click menu are all made inert, or the first tap
   * would both pick the title and open it.
   */
  selection?: { checked: boolean; onToggle: () => void };
  /**
   * Owned chapters are Pro-only. Threaded down to the quick-edit dialog's
   * SourceFields, which shows a Get Pro link instead of the checkbox and
   * range input for a free account. Required, not optional: every one of
   * this card's five page-level callers reads this from getIsPro() and
   * passes it, so none can render the dialog without deciding.
   */
  isPro: boolean;
  /** Whether an AniList-only title can be added, rather than only connected. */
  anilistConnected?: boolean;
}) {
  // Both live outside <ContextMenuContent> — Radix unmounts menu content on
  // close and would take them with it.
  const [dialog, setDialog] = useState<SourceDialogRequest | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  // Tracked so the menu only asks AniList for links once it is actually open:
  // the menu component stays mounted (Radix only unmounts its content), and a
  // shelf of cards asking up front would be one AniList request per title.
  const [menuOpen, setMenuOpen] = useState(false);
  // A menu or sheet edit shows here at once; the server's row replaces it
  // when the save's re-render arrives, or restores it if the save failed.
  const [row, patchRow] = useOptimistic(entry, (current, patch: CardPatch) =>
    current ? { ...current, ...patch } : current,
  );

  // Exactly one of the two is always passed. Not modelled as a union of two
  // prop shapes: that costs every call site its inference to catch a mistake
  // no caller is in a position to make, since which prop to pass follows from
  // what the page fetched.
  const view = given ?? entryView(row!);
  const { name, entry: tracked } = view;
  const body =
    layout === "row" ? (
      <EntryListItem
        view={view}
        removable={removable}
        anilistConnected={anilistConnected}
        onOpenSheet={() => setSheetOpen(true)}
      />
    ) : (
      <EntryGridBody
        view={view}
        removable={removable}
        anilistConnected={anilistConnected}
        onOpenSheet={() => setSheetOpen(true)}
      />
    );

  // Nothing tracked means nothing to act on: the menu, the sheet and the
  // source dialog all edit an entry that does not exist yet. The card stands
  // alone, with its Add button as the only action.
  if (selection) {
    return (
      <div className="relative">
        <div inert>{body}</div>
        <button
          type="button"
          aria-pressed={selection.checked}
          aria-label={`Select ${name}`}
          onClick={selection.onToggle}
          className={cn(
            "absolute inset-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
            layout === "row" ? "" : "rounded-md",
            selection.checked && "ring-2 ring-inset ring-primary bg-primary/10",
          )}
        >
          <span
            className={cn(
              "absolute flex size-6 items-center justify-center rounded-full border-2",
              layout === "row" ? "left-2 top-1/2 -translate-y-1/2" : "left-3.5 top-3.5",
              selection.checked
                ? "border-primary bg-primary text-primary-foreground"
                : "border-white bg-black/40",
            )}
          >
            {selection.checked ? <Check className="size-4" /> : null}
          </span>
        </button>
      </div>
    );
  }

  if (!tracked) return body;

  return (
    <ContextMenu onOpenChange={setMenuOpen}>
      <ContextMenuTrigger asChild>{body}</ContextMenuTrigger>

      <EntryCardMenu
        entry={tracked.row}
        onOpenDialog={setDialog}
        onPatch={patchRow}
        open={menuOpen}
      />

      {/* Both sit outside <ContextMenuContent>: Radix unmounts menu content on
      close and would take them with it. */}
      <EntryCardSheet
        entry={tracked.row}
        entryTitle={name}
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        onOpenDialog={setDialog}
        onPatch={patchRow}
      />

      <EntrySourceDialog
        entryId={tracked.id}
        entryTitle={name}
        request={dialog}
        attached={tracked.sources}
        catalog={catalog}
        // The row already carries MAL's count, so the quick-edit dialog can
        // offer the same "own all" shortcut the entry page does.
        total={view.malTotal}
        isPro={isPro}
        onClose={() => setDialog(null)}
      />
    </ContextMenu>
  );
});

/* ------------------------------------------------------------------------ */
/* Grid                                                                      */
/* ------------------------------------------------------------------------ */

/**
 * The cover card: the cover edge to edge, a Konsta list item for the text
 * beneath it, and the card's controls floating on glass in the top corner.
 *
 * The corner holds whatever this title offers: the read-through link and ⋯
 * for a tracked title, Add for one not on the shelf, a check for a curated
 * title that already is — the "works card" the discover shelves and the
 * entry page's "More from" row show.
 */
const EntryGridBody = forwardRef<
  HTMLDivElement,
  {
    view: EntryView;
    removable?: { collectionId: number; itemId: number };
    anilistConnected?: boolean;
    onOpenSheet: () => void;
  } & React.ComponentPropsWithoutRef<"div">
>(function EntryGridBody(
  { view, removable, anilistConnected, onOpenSheet, ...trigger },
  ref,
) {
  const { name, entry, total } = view;

  return (
    /* The corner controls cannot live inside the card link: the parser hoists
    a nested anchor out of its parent, so the server markup and the client tree
    disagree and hydration fails. They sit beside it under this wrapper, which
    is also what <ContextMenuTrigger asChild> injects its handlers into. */
    <div
      ref={ref}
      {...trigger}
      className="group/card relative h-full overflow-hidden rounded-md bg-card"
    >
      <CardLink
        href={view.entryHref}
        name={name}
        className="flex h-full flex-col focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        <div className="relative aspect-3/4 shrink-0 overflow-hidden bg-muted">
          <CoverImage
            src={view.coverUrl}
            title={name}
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 240px"
            className="transition-[transform,opacity] duration-200"
          />
          <div className="absolute inset-x-0 top-0 flex flex-wrap gap-1 p-2 pr-15">
            <StateBadges view={view} overlay />
          </div>
        </div>

        <ListItem
          component="div"
          titleWrapClassName="[&>*:first-child]:line-clamp-1"
          header={entry ? statusLabel(entry.listStatus) : undefined}
          // A heading, so a screen reader can jump between titles.
          title={<h3>{name}</h3>}
          subtitle={entry ? <SourceLine entry={entry} /> : undefined}
          footer={
            entry ? (
              <MetaLine
                parts={[
                  progressLabel(entry.chaptersRead, total),
                ]}
              />
            ) : (
              view.note
            )
          }
        />
        {/* Only for a tracked title with a known length: a catalog card has
            no progress, and an ongoing series has nothing to divide by. */}
        {entry && total ? (
          <Progressbar className="bg-primary/20" progress={Math.min(entry.chaptersRead / total, 1)} />
        ) : null}
      </CardLink>

      <div className="absolute right-2 top-2 flex flex-col-reverse items-end gap-1">
        <CardControls view={view} onOpenSheet={onOpenSheet} />
        {entry ? null : view.entryHref ? (
          <InLibraryMark />
        ) : (
          <AddTitleButton
            malMediaId={view.malMediaId}
            anilistMediaId={view.anilistMediaId}
            anilistConnected={anilistConnected}
            name={name}
          />
        )}
        {removable ? (
          <RemoveFromCollectionButton
            itemId={removable.itemId}
            collectionId={removable.collectionId}
            name={name}
          />
        ) : null}
      </div>
    </div>
  );
});

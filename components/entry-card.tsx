"use client";

import Link from "next/link";
import { forwardRef, Fragment, memo, useOptimistic, useState } from "react";
import { Check, Ellipsis, ExternalLink } from "lucide-react";

import { CoverImage } from "@/components/cover-image";
import { AddTitleButton } from "@/components/add-title-button";
import { RemoveFromCollectionButton } from "@/components/remove-from-collection-button";
import {
  EntryCardMenu,
  type CardPatch,
  type SourceDialogRequest,
} from "@/components/entry-card-menu";
import { EntrySourceDialog } from "@/components/entry-source-dialog";
import {
  HiatusBadge,
  MatureBadge,
  NoSourceBadge,
  OwnedBadge,
  sourceTitle,
  TrackedBadge,
} from "@/components/source-badge";
import { EntryCardSheet } from "@/components/entry-card-sheet";
import { ContextMenu, ContextMenuTrigger } from "@/components/ui/context-menu";
import type { LibraryRow } from "@/lib/data/entries";
import { progressLabel, statusLabel } from "@/lib/data/entry-labels";
import { entryView, type EntryView } from "@/lib/data/entry-view";
import type { Source } from "@/lib/data/rank-sources";
import { cn } from "@/lib/utils";
import { Block, Button, Card, Chip } from "konsta/react";

/**
 * How one title is drawn.
 *
 * `grid` is the overlay card — the art IS the card, with everything lettered
 * over it. `row` is the same vocabulary laid on its side for a list: a
 * thumbnail at the leading edge, the text in the middle, the stats trailing.
 */
export type EntryLayout = "grid" | "row";
export type EntrySize = "small" | "medium" | "large";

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
  size = "large",
  catalog = [],
  removable,
  selection,
  isPro,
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
  size?: EntrySize;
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
      <EntryRowBody
        view={view}
        removable={removable}
        onOpenSheet={() => setSheetOpen(true)}
      />
    ) : (
      <EntryGridBody
        view={view}
        size={size}
        removable={removable}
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
            layout === "row" ? "" : "rounded-2xl",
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
/* The corner / trailing controls, shared by both layouts                   */
/* ------------------------------------------------------------------------ */

/**
 * The read-through link and the ⋯ button, as one cluster.
 *
 * Both overlay the card, so every pixel they grow is artwork they hide — the
 * read link is sized for a finger on touch and left alone on a pointer, and
 * the ⋯ button exists only on touch.
 *
 * The ⋯ is visible on touch, and on a mouse only once focused. A pointer
 * reaches these actions by right-clicking the card, so a button sitting there
 * permanently would be clutter over the artwork. But `hidden` would take it
 * out of the tab order too, and a keyboard has no right-click — leaving
 * Shift+F10 as the only way in. `sr-only` keeps it reachable by Tab and
 * announced by a screen reader while showing nothing, and focus brings it back
 * into view so a sighted keyboard user can see where they are.
 *
 * Gated by media query rather than by measuring the pointer in JS, which keeps
 * it out of the hydration path — no pop-in on the first paint of a phone.
 */
function CardControls({
  view,
  onOpenSheet,
  overlay,
}: {
  view: EntryView;
  onOpenSheet: () => void;
  /** Frosted dark for cover art; theme surfaces for the row's solid ground. */
  overlay: boolean;
}) {
  const entry = view.entry;
  if (!entry) return null;

  const readAt = entry.readAt;
  const skin = overlay
    ? "bg-slate-900/70 text-white backdrop-blur-sm hover:bg-slate-900/90"
    : "bg-secondary text-secondary-foreground hover:bg-secondary/80";
  const ring =
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

  return (
    <>
      {/* The card owns the tap; this owns the read. Always visible: on touch
      there is no hover to reveal it, and "where do I read this" is the
      question the shelf exists to answer.

      Only the primary source gets a button. The rest are in the menu, which
      is the surface built for the full list. */}
      {/* {readAt ? (
        <a
          href={readAt.url!}
          target="_blank"
          rel="noopener noreferrer"
          title={`Read on ${readAt.sources!.name}`}
          aria-label={`Read ${view.name} on ${readAt.sources!.name}`}
          className={`inline-flex items-center justify-center rounded-full transition-colors ${skin} ${ring} ${
            overlay
              ? "size-7 pointer-coarse:size-10 pointer-coarse:[&_svg]:size-5"
              : "size-8 pointer-coarse:size-10"
          }`}
        >
          <ExternalLink className={overlay ? "size-3.5" : "size-4"} />
        </a>
      ) : null} */}
			{readAt && (
				<Button 
					component='a'
          href={readAt.url!}
          target="_blank"
          rel="noopener noreferrer"
          title={`Read on ${readAt.sources!.name}`}
          aria-label={`Read ${view.name} on ${readAt.sources!.name}`}
					rounded
					className="px-2 bg-black/40 backdrop-blur"
					>
						<ExternalLink className="size-4" />
					</Button>
			)}

      {/* <button
        type="button"
        onClick={onOpenSheet}
        aria-label={`Actions for ${view.name}`}
        className={`inline-flex size-10 items-center justify-center rounded-full transition-colors ${skin} ${ring} pointer-fine:sr-only pointer-fine:focus-visible:not-sr-only`}
      >
        <Ellipsis className="size-5" />
      </button> */}
				<Button 
					type="button"
					onClick={onOpenSheet}
					aria-label={`Actions for ${view.name}`}
					rounded
					className="px-2 bg-black/40 backdrop-blur"
					>
						<Ellipsis className="size-4" />
					</Button>
    </>
  );
}

/**
 * The link wrapper, or a plain div when there is nowhere to go.
 *
 * An untracked catalog title has no entry page — the Add button below the
 * cover is the whole point of that card — so it renders unwrapped rather than
 * as a dead link.
 */
function CardLink({
  href,
  name,
  className,
  children,
}: {
  href: string | null;
  name: string;
  className: string;
  children: React.ReactNode;
}) {
  if (!href) return <div className={className}>{children}</div>;

  return (
    <Link
      href={href}
      // Labelled with the title alone. Without it the accessible name is
      // everything inside — cover alt, badges, status, progress — read out as
      // one run-on string.
      aria-label={name}
      className={className}
    >
      {children}
    </Link>
  );
}

/* ------------------------------------------------------------------------ */
/* Shared text                                                               */
/* ------------------------------------------------------------------------ */

/**
 * The secondary line under a title: "Tapas · Reading · 41 / 179".
 *
 * Each part is its own span so a part can be found (and read) on its own; the
 * separators are plain text between them.
 */
type MetaPart = string | { text: string; title: string } | null | false | undefined;

function MetaLine({
  parts,
  className,
}: {
  parts: MetaPart[];
  className?: string;
}) {
  const shown = parts.filter(
    (p): p is string | { text: string; title: string } => Boolean(p),
  );
  if (shown.length === 0) return null;

  return (
    <p
      className={cn(
        "truncate text-[13px] leading-[18px] text-muted-foreground",
        className,
      )}
    >
      {shown.map((part, i) => (
        <Fragment key={i}>
          {i > 0 ? " · " : null}
          {typeof part === "string" ? (
            <span>{part}</span>
          ) : (
            <span title={part.title}>{part.text}</span>
          )}
        </Fragment>
      ))}
    </p>
  );
}

/**
 * The source a tracked title is read on, with its flags as a tooltip, plus a
 * count of the other places it is read. Null when nothing is recorded — the
 * NoSourceBadge says that instead.
 */
function sourceParts(entry: NonNullable<EntryView["entry"]>): MetaPart[] {
  const shown =
    entry.readAt ??
    entry.sources.find((es) => es.is_primary) ??
    entry.sources[0];
  if (!shown?.sources) return [];

  const others = entry.sources.length - 1;
  return [
    {
      text: shown.sources.name,
      title: sourceTitle({
        name: shown.sources.name,
        isPrimary: shown.is_primary,
        isPaid: shown.is_paid,
        isOfficial: shown.is_official,
        isHiatus: shown.is_hiatus,
        isOwned: shown.is_owned,
      }),
    },
    others > 0 ? `+${others}` : null,
  ];
}

/** The state badges, in the order the old card settled on. */
function StateBadges({ view, overlay }: { view: EntryView; overlay: boolean }) {
  const entry = view.entry;
  return (
    <>
      {entry && entry.sources.length === 0 ? <NoSourceBadge overlay={overlay} /> : null}
      {entry?.onHiatus ? <HiatusBadge overlay={overlay} /> : null}
      {entry?.ownedOutright ? <OwnedBadge overlay={overlay} /> : null}
      {!entry && view.entryHref ? <TrackedBadge overlay={overlay} /> : null}
      {view.mature ? <MatureBadge overlay={overlay} /> : null}
    </>
  );
}

/* ------------------------------------------------------------------------ */
/* Grid                                                                      */
/* ------------------------------------------------------------------------ */

/**
 * The design's CoverCard: a card surface with the cover inset at the top and
 * the title and subtitle beneath it, rather than lettered over the art.
 *
 * Compact (tighter padding, smaller title) below `sm`, as the mobile mockup
 * draws it, and always for the `small` size.
 */
const EntryGridBody = forwardRef<
  HTMLDivElement,
  {
    view: EntryView;
    size?: EntrySize;
    removable?: { collectionId: number; itemId: number };
    onOpenSheet: () => void;
  } & React.ComponentPropsWithoutRef<"div">
>(function EntryGridBody({ view, size, removable, onOpenSheet, ...trigger }, ref) {
  const { name, entry, total } = view;
  const compact = size === "small";
  // The corner controls sit over the cover, which is inset by the card's
  // padding — so their offset tracks it.
  const corner = compact ? "right-3.5 top-3.5" : "right-3.5 top-3.5 sm:right-4.5 sm:top-4.5";

  return (
    /* The corner controls cannot live inside the card link: the parser hoists
    a nested anchor out of its parent, so the server markup and the client tree
    disagree and hydration fails. They sit beside it under this wrapper, which
    is also what <ContextMenuTrigger asChild> injects its handlers into. */
    <div className="group/card h-full" ref={ref} {...trigger}>
      <Card
			className="relative flex h-full w-full flex-col my-0 ml-0"
      >
        <CardLink
          href={view.entryHref}
          name={name}
          className={cn(
            "flex flex-col rounded-[10px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card",
            compact ? "gap-2" : "gap-2 sm:gap-3",
          )}
        >
          <div className="relative aspect-[3/4] overflow-hidden rounded-[10px] bg-muted">
            <CoverImage
              src={view.coverUrl}
              title={name}
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 240px"
              className="transition-[transform,opacity] duration-200 group-hover/card:scale-105"
            />

            <div className="absolute inset-x-0 top-0 flex flex-wrap gap-1 p-1.5 pr-12">
              <StateBadges view={view} overlay />
            </div>
          </div>

          <div className="flex h-fit min-w-0 flex-col gap-0.5 px-0.5">
            <h3
              className={cn(
                "line-clamp-2 font-semibold text-foreground",
                compact
                  ? "text-[15px] leading-5"
                  : "text-[15px] leading-5 sm:text-[17px] sm:leading-[22px]",
              )}
            >
              {name}
            </h3>
            {entry ? (
              <>
                <MetaLine
                  parts={[...sourceParts(entry), statusLabel(entry.listStatus)]}
                />
                <MetaLine
                  parts={[
                    progressLabel(entry.chaptersRead, total),
                    entry.score ? `★ ${entry.score}` : null,
                  ]}
                />
								{/* <ProgressRail pct={entry.pct} /> */}
              </>
            ) : null}
          </div>
        </CardLink>

        <div className={cn("absolute flex flex-col-reverse items-center gap-1", corner)}>
          <CardControls view={view} onOpenSheet={onOpenSheet} overlay />
        </div>

        {removable ? (
          <div className={cn("absolute", corner)}>
            <RemoveFromCollectionButton
              itemId={removable.itemId}
              collectionId={removable.collectionId}
              name={name}
            />
          </div>
        ) : null}

        <CardFooter view={view} />
      </Card>
    </div>
  );
});

/**
 * The bar along the cover's bottom edge. With no known total there is no
 * percentage to draw, so the element is decorative and drops its role.
 */
function ProgressRail({ pct }: { pct: number | null }) {
  if (pct === null) return null;

  return (
    <div
      className="absolute inset-x-0 bottom-0 h-1 bg-black/25"
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={`${pct}% read`}
    >
      <div className="h-full bg-primary" style={{ width: `${pct}%` }} />
    </div>
  );
}

/* ------------------------------------------------------------------------ */
/* Row                                                                       */
/* ------------------------------------------------------------------------ */

/**
 * The design's ListRow: a 48×60 thumbnail, the title, and one subtitle line.
 *
 * It paints only its own card ground and no radius or border: the list it
 * sits in groups the rows into one rounded block with hairlines between them,
 * as an iOS inset-grouped list does.
 */
const EntryRowBody = forwardRef<
  HTMLDivElement,
  {
    view: EntryView;
    removable?: { collectionId: number; itemId: number };
    onOpenSheet: () => void;
  } & React.ComponentPropsWithoutRef<"div">
>(function EntryRowBody({ view, removable, onOpenSheet, ...trigger }, ref) {
  const { name, entry, total } = view;

  return (
    <div className="group/row relative bg-card" ref={ref} {...trigger}>
      <CardLink
        href={view.entryHref}
        name={name}
        // Right padding keeps the text clear of the trailing controls.
        className="flex min-h-11 items-center gap-3 py-3 pl-4 pr-16 transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring pointer-coarse:pr-28"
      >
        <div className="relative h-15 w-12 shrink-0 overflow-hidden rounded-lg bg-muted">
          <CoverImage src={view.coverUrl} fallback="icon" sizes="48px" />
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <div className="flex min-w-0 items-center gap-1.5">
            <h3 className="truncate text-[17px] font-semibold leading-[22px]">
              {name}
            </h3>
            <StateBadges view={view} overlay={false} />
          </div>
          {entry ? (
            <MetaLine
              parts={[
                ...sourceParts(entry),
                statusLabel(entry.listStatus),
                progressLabel(entry.chaptersRead, total),
                entry.score ? `★ ${entry.score}` : null,
              ]}
            />
          ) : view.note ? (
            <MetaLine parts={[view.note]} />
          ) : null}
        </div>
      </CardLink>

      <div className="absolute right-4 top-1/2 flex -translate-y-1/2 items-center gap-1">
        <CardControls view={view} onOpenSheet={onOpenSheet} overlay={false} />
        {/* No MyAnimeList id means no way to add it: addEntry writes to MAL
            first, so the button could only fail. */}
        {!entry && !view.entryHref && view.malMediaId !== null ? (
          <AddTitleButton malMediaId={view.malMediaId} name={name} compact />
        ) : null}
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

/* ------------------------------------------------------------------------ */
/* Footer — the untracked card's Add button and its editorial line           */
/* ------------------------------------------------------------------------ */

/**
 * What hangs below a grid card that is not on the shelf yet.
 *
 * Only the untracked case has anything here: a tracked card says everything it
 * has to say over the artwork, and a footer under it would break the grid's
 * even rows for no gain.
 */
function CardFooter({ view }: { view: EntryView }) {
  // A library card says everything over its artwork. Only the collection
  // shapes — which carry a note, or nowhere to link — have a footer.
  if (view.entry) return null;
  if (!view.note && view.entryHref) return null;

  return (
    <div className="grid gap-1.5 pt-1.5">
      {/* The editorial line, when there is one. It is what makes a curated
      shelf curated rather than a filtered list, so it sits under every card
      that has one. */}
      {view.note ? (
        <p className="line-clamp-2 px-0.5 text-xs text-muted-foreground">
          {view.note}
        </p>
      ) : null}
      {view.entryHref || view.malMediaId === null ? null : (
        <AddTitleButton malMediaId={view.malMediaId} name={view.name} />
      )}
    </div>
  );
}

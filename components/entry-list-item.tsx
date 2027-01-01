"use client";

import Link from "next/link";
import { forwardRef } from "react";
import { ListItem } from "konsta/react";

import { AddTitleButton } from "@/components/add-title-button";
import { useShowsCardPart } from "@/components/card-parts-provider";
import { CoverImage } from "@/components/cover-image";
import {
  CardControls,
  MetaLine,
  ProgressBar,
  SourceLine,
  StateBadges,
} from "@/components/entry-card-parts";
import { RemoveFromCollectionButton } from "@/components/remove-from-collection-button";
import { progressLabel, statusLabel } from "@/lib/data/entry-labels";
import type { EntryView } from "@/lib/data/entry-view";
import { cn } from "@/lib/utils";

/**
 * One title as a row of a Konsta inset list: a thumbnail, the title, and one
 * subtitle line. EntryCard renders it for `layout="row"` and wraps it in the
 * same menu, sheet and selection as the grid card.
 *
 * The trailing controls are children of the row, not its `after`: `after`
 * sits inside the row's link, and a link or button nested in a link is
 * hoisted out by the parser, which breaks hydration.
 */
const EntryListItem = forwardRef<
  HTMLElement,
  {
    view: EntryView;
    removable?: { collectionId: number; itemId: number };
    anilistConnected?: boolean;
    onOpenSheet: () => void;
  } & React.ComponentPropsWithoutRef<"div">
>(function EntryListItem(
  { view, removable, anilistConnected, onOpenSheet, ...trigger },
  ref,
) {
  const { name, entry, total } = view;
  const shows = useShowsCardPart();
  // Room for the trailing controls: two for a tracked title, one for Add.
  // Hiding a button from Settings gives its share back to the text.
  const controls = entry
    ? Number(shows("read")) + Number(shows("actions")) + Number(Boolean(removable))
    : 1;

  return (
    <ListItem
      {...trigger}
      ref={ref}
      className="relative"
      // Right padding keeps the text clear of the trailing controls; min-w-0
      // lets the column shrink to its share of the row, or a long title or
      // the progress count pushes it out under those controls.
      innerClassName={cn("min-w-0", controls === 1 && "pr-16", controls > 1 && "pr-28")}
      // No entry page means nowhere to go: an untracked title is a plain row.
      href={view.entryHref ?? undefined}
      chevron={false}
      // Konsta types linkComponent as a tag name, but renders whatever it is
      // given; next/link keeps navigation client-side. Labelled with the title
      // alone, or the badges and meta line are read out as one run-on name.
      linkComponent={Link as unknown as string}
      linkProps={{ "aria-label": name }}
      media={
        <div className="relative size-20 shrink-0 overflow-hidden rounded-md bg-muted">
          <CoverImage src={view.coverUrl} fallback="icon" sizes="80px" />
        </div>
      }
      header={entry && shows("status") ? statusLabel(entry.listStatus) : undefined}
      // A heading, as the grid card's is, so a screen reader can jump between
      // titles. Preflight resets its size; Konsta's title styles it.
      title={<h3 className="line-clamp-2">{name}</h3>}
      subtitle={entry && shows("source") ? <SourceLine entry={entry} /> : undefined}
      // Badges beside the title from sm up; on a phone that spot is under the
      // trailing controls and squeezes the title, so they sit in the footer.
      after={
        <span className="mr-1 hidden max-w-32 flex-wrap justify-end gap-1 sm:flex">
          <StateBadges view={view} overlay={false} />
        </span>
      }
      // The count and its bar sit at the foot, as on the grid card: beside
      // the title there was no room, and the trailing controls covered it.
      footer={
        <>
          <span className="flex flex-wrap gap-1 sm:hidden">
            <StateBadges view={view} overlay={false} />
          </span>
          {view.note ? <MetaLine parts={[view.note]} /> : null}
          {entry && shows("progress") ? <MetaLine parts={[progressLabel(entry.chaptersRead, total)]} /> : null}
          <ProgressBar view={view} className="mt-1 rounded-full max-w-xs" />
        </>
      }
    >
      <div className="absolute right-4 top-1/2 flex -translate-y-1/2 items-center gap-1">
        <CardControls view={view} onOpenSheet={onOpenSheet} />
        {view.entryHref ? null : (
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
    </ListItem>
  );
});

export default EntryListItem;

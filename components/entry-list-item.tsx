"use client";

import Link from "next/link";
import { forwardRef } from "react";
import { ListItem } from "konsta/react";

import { AddTitleButton } from "@/components/add-title-button";
import { CoverImage } from "@/components/cover-image";
import {
  CardControls,
  MetaLine,
  SourceLine,
  StateBadges,
} from "@/components/entry-card-parts";
import { RemoveFromCollectionButton } from "@/components/remove-from-collection-button";
import { progressLabel, statusLabel } from "@/lib/data/entry-labels";
import type { EntryView } from "@/lib/data/entry-view";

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

  return (
    <ListItem
      {...trigger}
      ref={ref}
      className="relative"
      // Right padding keeps the text clear of the trailing controls.
      innerClassName={entry ? "pr-28" : "pr-16"}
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
      header={entry ? statusLabel(entry.listStatus) : undefined}
      // A heading, as the grid card's is, so a screen reader can jump between
      // titles. Preflight resets its size; Konsta's title styles it.
      title={<h3 className="line-clamp-2">{name}</h3>}
      subtitle={entry ? <SourceLine entry={entry} /> : undefined}
      after={
        entry ? (
          <MetaLine
            parts={[
              progressLabel(entry.chaptersRead, total),
            ]}
          />
        ) : undefined
      }
      footer={
        <>
          <span className="flex flex-wrap gap-1">
            <StateBadges view={view} overlay={false} />
          </span>
          {view.note ? <MetaLine parts={[view.note]} /> : null}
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

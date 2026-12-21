import type { ComponentProps } from "react";

import { CollectionShelf } from "./collection-shelf";

type Shelf = ComponentProps<typeof CollectionShelf>["collection"];

/**
 * The viewer's own shelves, for Discover's "Your collections" tab. The tab is
 * its heading, and "New collection" sits beside the tabs.
 */
export function YourCollectionsSection({
  collections,
  isPro,
}: {
  collections: Shelf[];
  isPro: boolean;
}) {
  return (
    // Anchored so the entry page's "Make one" and "Manage your collections"
    // links land on this section rather than the top.
    <div id="your-collections" className="scroll-mt-24">
      {collections.length === 0 ? (
        <p className="mx-4 rounded-2xl bg-card px-4 py-3 text-[15px] leading-5 text-muted-foreground">
          Make one for anything you want to keep together — comfort rereads,
          a shortlist for a friend, everything you started and never
          finished.
        </p>
      ) : (
        collections.map((collection) => (
          <CollectionShelf key={collection.id} collection={collection} isPro={isPro} />
        ))
      )}
    </div>
  );
}

import type { ComponentProps } from "react";

import { CollectionShelf } from "@/components/collection-shelf";
import { NewCollection } from "@/components/collections/new-collection";
import { Section } from "@/components/grouped-list";

type Shelf = ComponentProps<typeof CollectionShelf>["collection"];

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
    <Section
      id="your-collections"
      className="scroll-mt-32 gap-4"
      title="Your collections"
      description="Your own groupings, private to you."
      action={<NewCollection />}
    >
      {collections.length === 0 ? (
        <p className="rounded-2xl bg-card px-4 py-3 text-[15px] leading-5 text-muted-foreground">
          Make one for anything you want to keep together — comfort rereads,
          a shortlist for a friend, everything you started and never
          finished.
        </p>
      ) : (
        collections.map((collection) => (
          <CollectionShelf key={collection.id} collection={collection} isPro={isPro} />
        ))
      )}
    </Section>
  );
}

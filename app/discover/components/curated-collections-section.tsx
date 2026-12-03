import type { ComponentProps } from "react";
import Link from "next/link";
import { Compass } from "lucide-react";

import { CollectionShelf } from "@/components/collection-shelf";
import { Section, textButtonClass } from "@/components/grouped-list";

type Shelf = ComponentProps<typeof CollectionShelf>["collection"];

export function CuratedCollectionsSection({
  collections,
  isPro,
}: {
  collections: Shelf[];
  isPro: boolean;
}) {
  return (
    <Section
      className="gap-4"
      title="Curated collections"
      description="Hand-picked titles worth a look."
    >
      {collections.length === 0 ? (
        // Curated collections are written from /admin, so an empty section
        // here means none have been published yet rather than that anything
        // failed. Say so, and send the reader somewhere useful.
        <div className="flex flex-col items-center gap-4 rounded-2xl bg-card px-4 py-8 text-center">
          <div className="grid size-16 place-items-center rounded-full bg-secondary text-muted-foreground">
            <Compass aria-hidden className="size-8" strokeWidth={1.6} />
          </div>
          <div className="grid max-w-sm gap-1">
            <h3 className="text-[17px] font-semibold leading-[22px]">
              No curated collections yet
            </h3>
            <p className="text-[15px] leading-5 text-muted-foreground">
              They show up here once they have been put together. In the
              meantime, your own shelf is where the reading happens.
            </p>
          </div>
          <Link href="/library" className={textButtonClass}>
            Go to your library
          </Link>
        </div>
      ) : (
        collections.map((collection) => (
          <CollectionShelf key={collection.id} collection={collection} isPro={isPro} />
        ))
      )}
    </Section>
  );
}

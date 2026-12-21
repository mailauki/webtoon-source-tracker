"use client";

import type { ComponentProps } from "react";
import Link from "next/link";
import { Compass } from "lucide-react";

import { CollectionShelf } from "./collection-shelf";
import { Section } from "@/components/list-section";
import { Block, Button, Card } from "konsta/react";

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
      title="Curated collections"
      description="Hand-picked titles worth a look."
    >
      <Block>
        {collections.length === 0 ? (
          // Curated collections are written from /admin, so an empty section
          // here means none have been published yet rather than that anything
          // failed. Say so, and send the reader somewhere useful.
          <Card className="flex flex-col items-center py-8 text-center">
            <div className="mx-auto mb-4 grid size-16 place-items-center rounded-full bg-secondary text-muted-foreground">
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
            <Button clear rounded component={Link} href="/library">
              Go to your library
            </Button>
          </Card>
        ) : (
          collections.map((collection) => (
            <CollectionShelf key={collection.id} collection={collection} isPro={isPro} />
          ))
        )}
      </Block>
    </Section>
  );
}

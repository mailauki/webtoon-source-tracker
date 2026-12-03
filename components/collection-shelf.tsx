import Link from "next/link";
import { ChevronRight } from "lucide-react";

import { textButtonClass } from "@/components/grouped-list";
import { cn } from "@/lib/utils";
import { EntryCard } from "@/components/entry-card";
import { collectionView } from "@/lib/data/entry-view";
import type { Collection } from "@/lib/data/collection-items";

/**
 * Where a collection's see-all page lives.
 *
 * Keyed on the slug for a curated row and the id for the viewer's own —
 * collections_shape_ck gives every curated row a slug and no user row one, so
 * the slug alone says which kind this is.
 */
export function collectionHref(collection: Pick<Collection, "id" | "slug">) {
  return collection.slug
    ? `/discover/${collection.slug}`
    : `/discover/collections/${collection.id}`;
}

/**
 * One collection — curated or the viewer's own — as a horizontally scrolling
 * row.
 *
 * The shelf scrolls sideways rather than wrapping, so several collections fit
 * on one screen and each stays one row tall however many titles it holds. The
 * negative margin lets the row bleed to the viewport edge inside AppShell's
 * padded main, which is what makes a partially-visible card at the right edge
 * read as "there is more this way" rather than as a clipped layout.
 *
 * A Server Component: the cards below are client-side for their add button,
 * but nothing here is, and the shelf is the part that renders per collection.
 */
export function CollectionShelf({
  collection,
  isPro,
}: {
  collection: Collection;
  /** Owned chapters are Pro-only; passed straight through to each card. */
  isPro: boolean;
}) {
  const href = collectionHref(collection);

  const heading = (
    <>
      <h3 className="text-[17px] font-semibold leading-[22px]">
        {collection.name}
      </h3>
      {collection.description ? (
        <p className="line-clamp-2 text-[13px] leading-[18px] text-muted-foreground">
          {collection.description}
        </p>
      ) : null}
    </>
  );

  return (
    <section className="grid gap-2">
      <div className="flex items-end justify-between gap-4 px-1">
        {/* The whole heading block is the link, not just the chevron: it is a
            larger target on a phone, and the chevron alone gives a screen
            reader nothing to announce. */}
        <Link
          href={href}
          className="group grid min-w-0 gap-0.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {heading}
        </Link>

        <Link
          href={href}
          aria-label={`See everything in ${collection.name}`}
          className={cn(textButtonClass, "shrink-0 gap-0.5 text-[15px]")}
        >
          See all
          <ChevronRight aria-hidden className="size-4" />
        </Link>
      </div>

      {collection.items.length === 0 ? (
        // Only the viewer's own shelves reach here empty — curated ones are
        // dropped when they have nothing to show. A just-made collection
        // still wants a row, and a way into the page that fills it.
        <Link
          href={href}
          className="rounded-2xl bg-card px-4 py-3 text-[15px] leading-5 text-muted-foreground transition-colors hover:text-foreground"
        >
          Nothing in here yet — open it to add titles from your library.
        </Link>
      ) : (
        <ul className="no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-2">
          {collection.items.map((item) => (
            <li key={item.id} className="w-[150px] shrink-0 snap-start sm:w-[170px]">
              <EntryCard view={collectionView(item)} isPro={isPro} size="small" />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

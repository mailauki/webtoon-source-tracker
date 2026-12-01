import Link from "next/link";
import { ChevronRight, Compass, LayoutGrid } from "lucide-react";

import { AppShell } from "@/components/app-shell";
import { CollectionShelf } from "@/components/collection-shelf";
import { NewCollection } from "@/components/collections/new-collection";
import { RandomPick } from "@/components/random-pick";
import {
  Group,
  LargeTitle,
  rowClass,
  Section,
  textButtonClass,
} from "@/components/grouped-list";
import { getLibraryPrefs, verifySession } from "@/lib/auth/dal";
import { getCuratedShelves, getMyShelves } from "@/lib/data/collections";
import { getLibrary } from "@/lib/data/entries";
import { getIsPro } from "@/lib/data/pro";
import { cn } from "@/lib/utils";

export const metadata = { title: "Discover" };

/**
 * Collections, as stacked shelves: the viewer's own, then the curated ones.
 *
 * The two used to be separate pages — /collections for yours, /discover for
 * the editorial ones — but they are the same thing to a reader: a named group
 * of titles with a see-all page behind it. They share the `collections` table
 * and differ only by whether owner_id is null, so they share a shelf here too.
 * The only difference that surfaces is who can edit: yours carry a "New
 * collection" button here and edit controls on their own page.
 *
 * Deliberately separate from /library. The library is your own shelf and
 * already carries status chips, source chips, sort, hide-hiatus and search;
 * discovery is a different question ("what should I read next") asked of a
 * different set of rows — titles you may not track at all. Putting these
 * shelves above the grid would have crowded both.
 *
 * Browsing by category is one banner from here, not a panel on the page. The
 * categories briefly sat above the shelves, and even capped to eight pills a
 * kind they ran to four rows before the first collection — which inverted
 * what this page is for. They live at /discover/categories now, and the
 * collections get the page back.
 *
 * Signed-in only, like the rest of the app: every RLS policy here is
 * `to authenticated`, so an anonymous visitor would see neither the
 * collections nor the covers.
 */
export default async function DiscoverPage() {
  await verifySession();

  const [mine, shelves, isPro, library, prefs] = await Promise.all([
    getMyShelves(),
    getCuratedShelves(),
    getIsPro(),
    getLibrary(),
    getLibraryPrefs(),
  ]);

  return (
    <AppShell>
      <div className="mx-auto grid w-full max-w-5xl gap-6">
        <LargeTitle
          title="Discover"
          subtitle="Your own collections alongside curated picks — add any of them straight to your library."
        />

        <Group>
          <Link
            href="/discover/categories"
            className={cn(
              rowClass,
              "transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
            )}
          >
            <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-primary text-primary-foreground">
              <LayoutGrid aria-hidden className="size-5" />
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="font-semibold">Browse by category</span>
              <span className="text-[13px] leading-[18px] text-muted-foreground">
                Genre, trope, theme or type
              </span>
            </span>
            <ChevronRight aria-hidden className="size-5 text-muted-foreground" />
          </Link>
        </Group>

        {library.length > 0 ? (
          <RandomPick
            isPro={isPro}
            entries={library}
            hideHiatus={prefs?.hide_hiatus ?? false}
            ownedOnly={prefs?.owned_only ?? false}
          />
        ) : null}

        {/* Anchored so the entry page's "Make one" and "Manage your
            collections" links land on this section rather than the top. */}
        <Section
          id="your-collections"
          className="scroll-mt-32 gap-4"
          title="Your collections"
          description="Your own groupings, private to you."
          action={<NewCollection />}
        >
          {mine.length === 0 ? (
            <p className="rounded-2xl bg-card px-4 py-3 text-[15px] leading-5 text-muted-foreground">
              Make one for anything you want to keep together — comfort rereads,
              a shortlist for a friend, everything you started and never
              finished.
            </p>
          ) : (
            mine.map((collection) => (
              <CollectionShelf
                key={collection.id}
                collection={collection}
                isPro={isPro}
              />
            ))
          )}
        </Section>

        <Section
          className="gap-4"
          title="Curated collections"
          description="Hand-picked titles worth a look."
        >
          {shelves.length === 0 ? (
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
            shelves.map((collection) => (
              <CollectionShelf
                key={collection.id}
                collection={collection}
                isPro={isPro}
              />
            ))
          )}
        </Section>
      </div>
    </AppShell>
  );
}

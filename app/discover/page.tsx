import { AppShell } from "@/components/app-shell";
import { RandomPick } from "./components/random-pick";
import { getLibraryPrefs, verifySession } from "@/lib/auth/dal";
import { getCuratedShelves, getMyShelves } from "@/lib/data/collections";
import { getLibrary } from "@/lib/data/entries";
import { getIsPro } from "@/lib/data/pro";
import { CategoryBanner } from "./components/category-banner";
import { CuratedCollectionsSection } from "./components/curated-collections-section";
import { YourCollectionsSection } from "./components/your-collections-section";
import { DiscoverTabs } from "./components/discover-tabs";

export const metadata = { title: "Discover" };

/**
 * Collections, as two tabs of shelves: the viewer's own, and the curated ones.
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
 * Browsing by category is one row from here, beside "Surprise me", not a
 * panel on the page. The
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
      <DiscoverTabs
        yours={<YourCollectionsSection collections={mine} isPro={isPro} />}
        curated={<CuratedCollectionsSection collections={shelves} isPro={isPro} />}
      >
        <p className="k-block px-4 text-[15px] leading-5 text-muted-foreground">
          Your own collections alongside curated picks — add any of them straight to your library.
        </p>

        <CategoryBanner>
          {library.length > 0 ? (
            <RandomPick
              isPro={isPro}
              entries={library}
              hideHiatus={prefs?.hide_hiatus ?? false}
              ownedOnly={prefs?.owned_only ?? false}
            />
          ) : null}
        </CategoryBanner>
      </DiscoverTabs>
    </AppShell>
  );
}

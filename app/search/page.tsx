import Link from "next/link";

import { AppShell } from "@/components/app-shell";
import NavToolbar from "@/components/nav-toolbar";
import { CatalogResults } from "./components/catalog-results";
import { LibraryResults } from "./components/library-results";
import { SearchField } from "./components/search-field";
import { SearchFilters } from "./components/search-filters";
import { SearchPrompt } from "./components/search-prompt";
import { SearchSwitches } from "./components/search-switches";
import {
  getAniListConnection,
  getLibraryPrefs,
  getMalConnection,
  isAgeConfirmedAdult,
  verifySession,
} from "@/lib/auth/dal";
import { getLibrary } from "@/lib/data/entries";
import { getIsPro } from "@/lib/data/pro";
import { resolveMediaKind } from "@/lib/data/search";
import { getSources } from "@/lib/data/sources";

export const metadata = { title: "Search" };

/**
 * One page for both halves of finding a title.
 *
 * Search used to be a collapsing field in the library header, filtering the
 * shelf, with the MyAnimeList catalog behind a button underneath it. That put
 * the two questions in the wrong order for the one the app is actually asked
 * most often — "is this on MyAnimeList, and can I add it" — and it made the
 * library page carry a second, unrelated result set below its grid.
 *
 * Here the catalog leads: it searches on its own as soon as the term settles,
 * and the shelf is matched alongside it so that finding a title you already
 * track is still one gesture rather than a trip back to /library. Keeping both
 * on one page is also what lets the catalog drop titles you already have — it
 * can only do that honestly when the ones it dropped are visible above it.
 *
 * Both catalogs are searched without needing either account connected — see
 * app/api/catalog/search/route.ts. The MyAnimeList connection still matters
 * for *adding* a title, which is a write.
 *
 * This page takes no search params. The term is client state and never reaches
 * the URL: writing `?q=` per settled keystroke re-rendered the page under a
 * focused input, which on a phone closes the keyboard mid-word. See
 * app/search/components/search-filters.tsx.
 */
export default async function SearchPage() {
  await verifySession();

  // The switches are per-user preferences, so they seed from the same row the
  // library chips use. Missing values resolve to their defaults: webtoons, and
  // no adult titles.
  const [prefs, connection, anilist] = await Promise.all([
    getLibraryPrefs(),
    getMalConnection(),
    getAniListConnection(),
  ]);

  // Searching needs no connection, but adding a title MyAnimeList does not
  // have writes to AniList — so the catalog cards need to know whether that
  // is possible before offering the button.
  const anilistConnected =
    anilist !== null && anilist.status === "active";

  // The shelf is fetched whole, exactly as /library fetches it: matching a
  // title against rows already in the browser is what lets a keystroke narrow
  // the results in the same render, with no round-trip to interrupt typing.
  // The two source lists are what an EntryCard needs to offer its menu.
  const [entries, sources, isAdult, isPro] = await Promise.all([
    getLibrary(),
    getSources(),
    isAgeConfirmedAdult(),
    getIsPro(),
  ]);
  return (
    // Wraps the shell: the field renders into the header's sticky row and the
    // results into the body, and both run off the same term.
    <SearchFilters
      initial={{
        includeNsfw: prefs?.search_include_nsfw ?? false,
        mediaKind: resolveMediaKind(prefs?.search_media_kind),
      }}
      entries={entries}
      // Presentation only; the route enforces the same floor on every request.
      matureLocked={!isAdult}
    >
      <AppShell>
        <NavToolbar
				pageTitle="Search"
				subnavbar={
					<div className="flex flex-col w-full gap-2 mt-12">
						<SearchField />
						<SearchSwitches />
					</div>
				}
				/>
        <div className="relative grid gap-4 mt-12">

          {/* Sticky, as the library's toolbar is: the field follows the reader
              down a long result list. The switches sit under it rather than
              beside it — on a phone the field needs the full width, and they
              change what a search means rather than how it is typed. */}
          {/* <div className="sticky top-15 z-30 -mx-4 grid gap-2 bg-background/85 px-4 py-2 backdrop-blur">
            <SearchField />
            <SearchSwitches />
          </div> */}

          {/* Searching no longer depends on this — the catalog half falls back
              to the app's own client id — so the banner says what an expired
              connection actually costs now: adding a title still writes to
              MyAnimeList, and that needs a live token. */}
          {connection?.status === "needs_reauth" ? (
            <p className="rounded-2xl bg-card px-4 py-3 text-[15px] leading-5 text-destructive">
              Your MyAnimeList connection expired. Search still works, but you
              cannot add titles until you{" "}
              <Link href="/api/mal/connect" className="font-semibold text-primary">
                reconnect
              </Link>
              .
            </p>
          ) : null}

          <SearchPrompt />
          <LibraryResults catalog={sources} isPro={isPro} />
          <CatalogResults anilistConnected={anilistConnected} />
        </div>
      </AppShell>
    </SearchFilters>
  );
}

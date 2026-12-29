import Link from "next/link";

import { AppShell } from "@/components/app-shell";
import { LibraryEntries, LibraryFilters } from "./components/library-entries";
import { Button } from "@/components/ui/button";
import {
  getLibraryPrefs,
  getAniListConnection,
  getMalConnection,
  isAgeConfirmedAdult,
  verifySession,
} from "@/lib/auth/dal";
import { getCollectionTargets } from "@/lib/data/collections";
import { getLibrary } from "@/lib/data/entries";
import {
  resolveActiveChip,
  resolveLayout,
  resolvePublication,
  resolveSort,
} from "@/lib/data/library-prefs";
import { resolveOfficial } from "@/lib/data/pick-random";
import { getIsPro } from "@/lib/data/pro";
import { getSources } from "@/lib/data/sources";
import { cn } from "@/lib/utils";
import { EmptyState } from "./components/empty-state";
import { LibraryNotices } from "@/components/library-notices";
import { LibraryToolbar } from "./components/library-toolbar";
import { LibraryFilterSidebar, StatusTabs } from "./components/library-filter-menu";
import NavToolbar from "@/components/nav-toolbar";
import { SyncChangesButton } from "@/components/sync-changes-button";
import { SyncButton } from "@/components/sync-button";
import { countUnsynced, nextRefreshDue, syncSummary } from "@/lib/sync/staleness";

const BIG_BUTTON = "h-11 w-full rounded-[10px] text-[17px] font-semibold";

const STATUS_CHIPS = [
  { value: "reading", label: "Reading" },
  { value: "completed", label: "Completed" },
  { value: "on_hold", label: "On hold" },
  { value: "dropped", label: "Dropped" },
  { value: "plan_to_read", label: "Plan to read" },
];

export const metadata = { title: "Library" };

export default async function LibraryPage() {
  await verifySession();
  // One round-trip for everything the page branches on. The prefs and the
  // age check are wasted only on the onboarding state below, which is rare.
  const [connection, anilist, prefs, canSeeNsfw] = await Promise.all([
    getMalConnection(),
    getAniListConnection(),
    getLibraryPrefs(),
    isAgeConfirmedAdult(),
  ]);

  const malLinked = !!connection && connection.status !== "disconnected";
  const anilistLinked = !!anilist && anilist.status !== "disconnected";

  // The CTA is for an account linked to NEITHER site. Either one on its own is
  // a complete way to use the app: AniList can hold titles MyAnimeList does
  // not have, and gating the shelf on MAL would hide a library the user can
  // see perfectly well on anilist.co.
  if (!malLinked && !anilistLinked) {
    return (
      <AppShell>
        <NavToolbar pageTitle="Library" />
        <EmptyState
          title="Connect a reading list"
          body="Your reading list lives on MyAnimeList or AniList. Connect either one to bring your titles in, then record where you actually read each one."
          note={
            connection?.status === "disconnected" ||
            anilist?.status === "disconnected"
              ? "Your saved sources are still here — reconnecting restores everything."
              : undefined
          }
          actions={
            <>
              <Button asChild className={BIG_BUTTON}>
                <Link href="/api/mal/connect">Connect MyAnimeList</Link>
              </Button>
              <Button asChild variant="secondary" className={cn(BIG_BUTTON, "font-normal")}>
                <Link href="/api/anilist/connect">Connect AniList</Link>
              </Button>
            </>
          }
        />
      </AppShell>
    );
  }

  // Status, source and sort are all applied in the browser. The rows below
  // carry every field they narrow on, so none of them needs a round-trip.
  // This page takes no search params: searching moved to /search, which does
  // both halves of it — this shelf and the MyAnimeList catalog — off one
  // term.
  const activeStatus = resolveActiveChip(prefs?.status);
  const activeSource = resolveActiveChip(prefs?.source);
  const activeSort = resolveSort(prefs?.sort);
  // Grid unless the user asked for the list. See resolveLayout for why an
  // unrecognised stored value falls back rather than throwing.
  const activeLayout = resolveLayout(prefs?.layout);
  // Both default to off: a title should never disappear from the shelf on a
  // visit where the user did not ask for it. That matters more for owned-only,
  // which would otherwise empty the shelf of anyone who has marked nothing.
  const hideHiatus = prefs?.hide_hiatus ?? false;
  const ownedOnly = prefs?.owned_only ?? false;
  // Both series by default, like the toggles: nothing disappears on a visit
  // where the user did not ask for it.
  const publication = resolvePublication(prefs?.publication);
  // The stored preference matters only for a viewer who may see adult titles
  // at all; getLibrary() has already removed them for everyone else, so the
  // toggle would filter an empty set and the menu hides it.
  const hideNsfw = canSeeNsfw && (prefs?.hide_nsfw ?? false);
  const official = resolveOfficial(prefs?.official);
  const hidePaid = prefs?.hide_paid ?? false;

  const [entries, sources, isPro, collections] = await Promise.all([
    getLibrary(),
    getSources(),
    getIsPro(),
    getCollectionTargets(),
  ]);
  // Both tallied from the shelf already in hand rather than queried again:
  // getLibrary reads every row and has already screened out adult titles, so
  // these agree with the grid by construction and cost no round-trips.
  const statusCounts: Record<string, number> = {};
  for (const e of entries) {
    statusCounts[e.list_status] = (statusCounts[e.list_status] ?? 0) + 1;
  }
  // When the shelf refreshes itself. Only the sites a pull can reach count:
  // one waiting on a reconnect would otherwise keep it "due" forever.
  const refreshDueAt = nextRefreshDue([
    ...(connection?.status === "active" ? [connection.last_synced_at] : []),
    ...(anilist?.status === "active" ? [anilist.last_synced_at] : []),
  ]);

  const statusChips = STATUS_CHIPS.map((chip) => ({
    ...chip,
    count: statusCounts[chip.value],
  })).filter((chip) => (chip.count ?? 0) > 0);

  // Only offer sources the user could actually be filtering by.
  const sourceChips = sources
    .filter((s) => s.slug !== "other" || s.owner_id !== null)
    .map((s) => ({ value: s.slug ?? `custom-${s.id}`, label: s.name }));

  const unsynced = countUnsynced(entries);

  return (
    // Wraps the whole shell: the filter menu renders into the header slot and
    // the grid into the body, and a choice in the menu has to move the grid.
    <LibraryFilters
      canSeeNsfw={canSeeNsfw}
      initial={{
        status: activeStatus,
        source: activeSource,
        hideHiatus,
        ownedOnly,
        publication,
        hideNsfw,
        official,
        hidePaid,
        sort: activeSort,
        layout: activeLayout,
      }}
      entries={entries}
    >
      <AppShell>
        <NavToolbar
          pageTitle="Library"
          // Sync now, which also runs by itself once due; and Retry sync
          // only while an edit saved here has not made it out to the sites.
          right={
            <>
              {unsynced > 0 ? <SyncChangesButton count={unsynced} /> : null}
              <SyncButton
                compact
                dueAt={refreshDueAt}
                {...syncSummary([
                  ...(malLinked ? [connection.last_synced_at] : []),
                  ...(anilistLinked ? [anilist.last_synced_at] : []),
                ])}
              />
            </>
          }
          subnavbar={
            <LibraryToolbar sources={sourceChips} statuses={statusChips} total={entries.length} />
          }
        />
        {/* Plain block flow, not a grid: Konsta's blocks carry 32px margins
            that are meant to collapse into each other, and inside a grid they
            stacked instead (notice, gap and shelf came to 80px). */}
        <div className="relative">
          <StatusTabs statuses={statusChips} total={entries.length} />
          <LibraryNotices
            malExpired={connection?.status === "needs_reauth"}
            anilistExpired={anilist?.status === "needs_reauth"}
          />
          <LibraryFilterSidebar sources={sourceChips} />
          {/* The grid fits its columns to the shelf's width (a container
              query, see LibraryEntries), which the open filter panel takes
              from. A query container is its own formatting context, so the
              shelf's top margin cannot collapse out through it: the wrapper
              takes that margin instead, and collapses with the notice's. */}
          <div className="@container mt-8 min-w-0 [&>:first-child]:mt-0">
            <LibraryEntries
              entries={entries}
              catalog={sources}
              collections={collections}
              isPro={isPro}
              emptyFiltered={
                <EmptyState
                  title="No titles match"
                  body="Try a different filter, or look the title up on Search."
                />
              }
              // Both empty states are supplied as rendered nodes and the grid
              // picks between them: which one applies depends on the filters,
              // which are client state, and a node cannot be chosen here
              // without re-rendering this page per click.
              emptyUnfiltered={
                <EmptyState
                  title="Your library is empty"
                  body="Use the sync button at the top to bring your list in, or find a series to add."
                  actions={
                    <Button asChild className={BIG_BUTTON}>
                      <Link href="/search">Add your first series</Link>
                    </Button>
                  }
                />
              }
            />
          </div>
        </div>
      </AppShell>
    </LibraryFilters>
  );
}

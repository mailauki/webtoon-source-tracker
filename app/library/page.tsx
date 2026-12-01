import Link from "next/link";
import { BookOpen, Search } from "lucide-react";

import { AppShell } from "@/components/app-shell";
import { LayoutToggle, LibraryFilterMenu } from "@/components/library-filter-menu";
import {
  LibraryFilters,
  LibraryGrid,
  SelectToggle,
} from "@/components/library-grid";
import { SyncButton } from "@/components/sync-button";
import { Button } from "@/components/ui/button";
import {
  getLibraryPrefs,
  getAniListConnection,
  getMalConnection,
  isAgeConfirmedAdult,
  verifySession,
} from "@/lib/auth/dal";
import { countUnmatchedToAniList } from "@/lib/data/cross-search";
import { findDuplicates } from "@/lib/data/duplicates";
import { getDismissedDuplicates, getLibrary } from "@/lib/data/entries";
import {
  resolveActiveChip,
  resolveLayout,
  resolvePublication,
  resolveSort,
} from "@/lib/data/library-prefs";
import { resolveOfficial } from "@/lib/data/pick-random";
import { getIsPro } from "@/lib/data/pro";
import { getSources } from "@/lib/data/sources";
import { formatLastSynced, isStale, nextRefreshDue } from "@/lib/sync/staleness";
import { cn } from "@/lib/utils";

const TITLE_CLASS = "px-1 text-[34px] font-bold leading-[41px]";
const NOTICE_CLASS = "rounded-2xl bg-card px-4 py-3 text-[15px] leading-5";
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
        <h1 className={TITLE_CLASS}>Library</h1>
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

  const [entries, sources, isPro, dismissed] = await Promise.all([
    getLibrary(),
    getSources(),
    getIsPro(),
    getDismissedDuplicates(),
  ]);
  // Both tallied from the shelf already in hand rather than queried again:
  // getLibrary reads every row and has already screened out adult titles, so
  // these agree with the grid by construction and cost no round-trips.
  const statusCounts: Record<string, number> = {};
  for (const e of entries) {
    statusCounts[e.list_status] = (statusCounts[e.list_status] ?? 0) + 1;
  }
  // Whichever sites are linked, the shelf is stale when ANY of them is due —
  // one button refreshes from them all, so it should flag a refresh as due if
  // there is anything for it to do. The label follows the oldest of the two
  // for the same reason.
  const syncedAts = [
    ...(malLinked ? [connection!.last_synced_at] : []),
    ...(anilistLinked ? [anilist!.last_synced_at] : []),
  ];
  const stale = syncedAts.some((at) => isStale(at));
  // Nulls first: a site that has never synced is the oldest thing there is.
  const oldestSyncedAt = syncedAts.includes(null)
    ? null
    : syncedAts.sort()[0] ?? null;
  // When the button should refresh on its own. Only the sites a pull can
  // reach count: one waiting on a reconnect would otherwise keep the shelf
  // "due" forever, and the reconnect notice below is what it needs instead.
  const refreshDueAt = nextRefreshDue([
    ...(connection?.status === "active" ? [connection.last_synced_at] : []),
    ...(anilist?.status === "active" ? [anilist.last_synced_at] : []),
  ]);

  /**
   * Titles that exist here but have never been matched to AniList.
   *
   * Refresh library only ever PULLS — MyAnimeList into the app, AniList into
   * the app. Copying the library the other way is a bulk write to an account
   * this app does not own, so it stays behind the confirmation dialog on
   * /settings. What this count fixes is the button quietly doing half of what
   * "sync" sounds like: without a word here, a user who expected their MAL
   * list to appear on AniList has no way to find out why it did not.
   *
   * Counted from rows already on the page rather than with another query.
   * `anilist_media_id` is filled in as titles get matched, so this shrinks on
   * its own as the account sync is run.
   */
  const unpushedToAniList = anilistLinked
    ? countUnmatchedToAniList(entries)
    : 0;

  // From the rows already on the page. Reviewed on /settings, not here: a
  // merge is a deliberate act, not something to do from the shelf.
  const duplicateCount = findDuplicates(entries, dismissed).length;

  // Named in the order they are authoritative: MyAnimeList owns any title it
  // has, AniList covers the rest.
  const linkedLabel = [
    malLinked ? `MyAnimeList as ${connection!.mal_username}` : null,
    anilistLinked ? `AniList as ${anilist!.anilist_username}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const statusChips = STATUS_CHIPS.map((chip) => ({
    ...chip,
    count: statusCounts[chip.value],
  })).filter((chip) => (chip.count ?? 0) > 0);

  // Only offer sources the user could actually be filtering by.
  const sourceChips = sources
    .filter((s) => s.slug !== "other" || s.owner_id !== null)
    .map((s) => ({ value: s.slug ?? `custom-${s.id}`, label: s.name }));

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
        <div className="grid gap-4">
          <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
            <div className="grid gap-0.5">
              <h1 className={TITLE_CLASS}>Library</h1>
              {/* The whole shelf, deliberately — this is a standing fact
                  about the library, not a running count of what the filters
                  have left. The filter sheet's button shows that. */}
              <p className="px-1 text-[15px] leading-5 text-muted-foreground">
                {entries.length} series · {linkedLabel}
              </p>
            </div>

            <SyncButton
              lastSyncedLabel={formatLastSynced(oldestSyncedAt)}
              stale={stale}
              dueAt={refreshDueAt}
            />
          </div>

          {/* One sticky row of controls, as the design's toolbar: search, the
              filter sheet, the view switch and select. Sticky so the shelf's
              controls stay one tap away however far down it the reader is. */}
          <div className="sticky top-15 z-30 -mx-4 flex items-center gap-2 bg-background/85 px-4 py-2 backdrop-blur">
            <Link
              href="/search"
              className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-[10px] bg-secondary px-3 text-[17px] text-muted-foreground transition-colors hover:bg-secondary/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Search aria-hidden className="size-5 shrink-0" />
              <span className="truncate">Search</span>
            </Link>
            <LibraryFilterMenu statuses={statusChips} sources={sourceChips} />
            <LayoutToggle />
            <SelectToggle />
          </div>

          {connection?.status === "needs_reauth" ? (
            <p className={cn(NOTICE_CLASS, "text-destructive")}>
              Your MyAnimeList connection expired.{" "}
              <Link href="/api/mal/connect" className="font-semibold text-primary">
                Reconnect
              </Link>
            </p>
          ) : null}

          {/* Only when there is something to do about it, and only when
              AniList is actually connected — otherwise the AniList section on
              /settings is the thing to point at, not the sync. */}
          {unpushedToAniList > 0 && anilist?.status === "active" ? (
            <p className={cn(NOTICE_CLASS, "text-muted-foreground")}>
              {unpushedToAniList}{" "}
              {unpushedToAniList === 1 ? "title isn't" : "titles aren't"} on
              AniList yet. Refreshing only brings titles in —{" "}
              <Link href="/settings/copy-between-sites" className="font-semibold text-primary">
                copy them to AniList
              </Link>{" "}
              from Settings.
            </p>
          ) : null}

          {duplicateCount > 0 ? (
            <p className={cn(NOTICE_CLASS, "text-muted-foreground")}>
              {duplicateCount}{" "}
              {duplicateCount === 1 ? "title may be" : "titles may be"} in your
              library twice, once from each site.{" "}
              <Link href="/settings/duplicates" className="font-semibold text-primary">
                Review
              </Link>
            </p>
          ) : null}

          {anilist?.status === "needs_reauth" ? (
            <p className={cn(NOTICE_CLASS, "text-destructive")}>
              Your AniList connection expired.{" "}
              <Link href="/api/anilist/connect" className="font-semibold text-primary">
                Reconnect
              </Link>
            </p>
          ) : null}

          <LibraryGrid
            entries={entries}
            catalog={sources}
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
                body="Use the refresh button beside the title to bring your list in, or find a series to add."
                actions={
                  <Button asChild className={BIG_BUTTON}>
                    <Link href="/search">Add your first series</Link>
                  </Button>
                }
              />
            }
          />
        </div>
      </AppShell>
    </LibraryFilters>
  );
}

/** The design's empty state: an icon in a circle, a title, a line, actions. */
function EmptyState({
  title,
  body,
  actions,
  note,
}: {
  title: string;
  body: string;
  actions?: React.ReactNode;
  note?: string;
}) {
  return (
    <div className="flex min-h-[50vh] items-center justify-center py-8">
      <div className="flex w-full max-w-[360px] flex-col items-center gap-5 text-center">
        <div className="flex size-24 items-center justify-center rounded-full bg-secondary text-muted-foreground">
          <BookOpen aria-hidden className="size-12" strokeWidth={1.6} />
        </div>
        <div className="grid gap-1.5">
          <p className="text-[22px] font-bold leading-7">{title}</p>
          <p className="text-[17px] leading-[22px] text-pretty text-muted-foreground">{body}</p>
        </div>
        {actions ? <div className="grid w-full gap-2">{actions}</div> : null}
        {note ? (
          <p className="text-[13px] leading-[18px] text-muted-foreground">{note}</p>
        ) : null}
      </div>
    </div>
  );
}

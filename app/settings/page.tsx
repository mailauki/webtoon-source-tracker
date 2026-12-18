import { AppShell } from "@/components/app-shell";
import NavToolbar from "@/components/nav-toolbar";
import {
  getAniListConnection,
  getLibraryPrefs,
  getMalConnection,
  getProfile,
  getUserIdentities,
  hidesMatureTitles,
  isAdmin,
  isAgeConfirmedAdult,
  verifySession,
} from "@/lib/auth/dal";
import {
  countTitlesBySource,
  getGenres,
  getRemovalRules,
  getSources,
} from "@/lib/data/sources";
import { countUnmatchedToAniList } from "@/lib/data/cross-search";
import { findDuplicates } from "@/lib/data/duplicates";
import { getDismissedDuplicates, getLibrary } from "@/lib/data/entries";
import { getIsPro } from "@/lib/data/pro";
import { formatLastSynced, isStale, nextRefreshDue } from "@/lib/sync/staleness";
import { AboutSection } from "./components/about-section";
import { AccountSection } from "./components/account-section";
import { AppearanceSection } from "./components/appearance-section";
import { ContentSection } from "./components/content-section";
import { ErrorBanner } from "./components/error-banner";
import { LibraryNotices } from "./components/library-notices";
import { ExclusionRulesSection } from "./components/exclusion-rules-section";
import { PasswordSection } from "./components/password-section";
import { SourcesSection } from "./components/sources-section";
import { SyncSection } from "./components/sync-section";

export const metadata = { title: "Settings" };

// Applies to the server actions this page runs. The account sync is a route
// handler (app/api/account-sync) and sets its own.
export const maxDuration = 60;

export default async function SettingsPage({
  searchParams,
}: PageProps<"/settings">) {
  await verifySession();

  const params = await searchParams;
  const error = typeof params.error === "string" ? params.error : undefined;

  const [
    profile,
    identities,
    connection,
    anilist,
    catalog,
    hideMature,
    isAdult,
    isPro,
    removalRules,
    genres,
    library,
    dismissed,
    admin,
    prefs,
  ] = await Promise.all([
    getProfile(),
    getUserIdentities(),
    getMalConnection(),
    getAniListConnection(),
    getSources(),
    hidesMatureTitles(),
    isAgeConfirmedAdult(),
    getIsPro(),
    getRemovalRules(),
    getGenres(),
    getLibrary(),
    getDismissedDuplicates(),
    isAdmin(),
    getLibraryPrefs(),
  ]);
  const duplicates = findDuplicates(library, dismissed);

  const malLinked = connection !== null && connection.status !== "disconnected";
  const anilistLinked = anilist !== null && anilist.status !== "disconnected";
  // The copy between sites needs both sides live. An expired connection on
  // either side hides its row, and that side asks for a reconnect instead.
  const canSyncAccounts =
    connection?.status === "active" && anilist?.status === "active";

  const customSources = catalog.filter((s) => s.owner_id !== null);
  const sourceCounts = countTitlesBySource(library);
  // Library titles across the shared catalog: the per-source counts summed, so
  // a title held at two main sources counts at each, as on that page.
  const mainTitleCount = catalog
    .filter((s) => s.owner_id === null)
    .reduce((sum, s) => sum + (sourceCounts[s.id] ?? 0), 0);

  const hasPassword = identities.some((i) => i.provider === "email");

  // Whichever sites are linked, the library is stale when ANY of them is due —
  // one button refreshes from them all, so it should flag a refresh as due if
  // there is anything for it to do. The label follows the oldest of the two
  // for the same reason.
  const syncedAts = [
    ...(malLinked ? [connection.last_synced_at] : []),
    ...(anilistLinked ? [anilist.last_synced_at] : []),
  ];
  // Nulls first: a site that has never synced is the oldest thing there is.
  const oldestSyncedAt = syncedAts.includes(null)
    ? null
    : (syncedAts.sort()[0] ?? null);
  // Only the sites a pull can reach count: one waiting on a reconnect would
  // otherwise keep the library "due" forever.
  const refreshDueAt = nextRefreshDue([
    ...(connection?.status === "active" ? [connection.last_synced_at] : []),
    ...(anilist?.status === "active" ? [anilist.last_synced_at] : []),
  ]);

  // Same wording as AniList's below: an expired connection still names the
  // account, so it is clear which one to reconnect.
  const malStatus = !malLinked
    ? "Not connected"
    : connection.status === "needs_reauth"
      ? `${connection.mal_username} · connection expired`
      : `Connected as ${connection.mal_username}`;
  const anilistStatus = !anilistLinked
    ? "Not connected"
    : anilist.status === "needs_reauth"
      ? `${anilist.anilist_username} · connection expired`
      : `Connected as ${anilist.anilist_username}`;

  return (
    <AppShell>
      <NavToolbar pageTitle="Settings" />
      <div className="relative mx-auto w-full max-w-3xl">
        <ErrorBanner error={error} />
        <div className="grid gap-2 px-4">
          <LibraryNotices
            malExpired={connection?.status === "needs_reauth"}
            anilistActive={anilist?.status === "active"}
            // Refresh only pulls, so titles never matched to AniList stay off
            // it until they are copied there; this says so.
            unpushedToAniList={anilistLinked ? countUnmatchedToAniList(library) : 0}
          />
        </div>
        <AccountSection
          displayName={profile?.display_name ?? null}
          identities={identities}
          isPro={isPro}
          admin={admin}
        />
        <PasswordSection hasPassword={hasPassword} />
        <SyncSection
          unsynced={library.filter((e) => e.pending_sync_at !== null).length}
          mal={{
            linked: malLinked,
            status: malStatus,
            expired: connection?.status === "needs_reauth",
          }}
          anilist={{
            linked: anilistLinked,
            status: anilistStatus,
            expired: anilist?.status === "needs_reauth",
          }}
          isPro={isPro}
          lastCopied={
            canSyncAccounts
              ? anilist.last_synced_at
                ? formatLastSynced(anilist.last_synced_at)
                : "Never synced"
              : null
          }
          duplicateCount={malLinked && anilistLinked ? duplicates.length : null}
          refresh={
            malLinked || anilistLinked
              ? {
                  count: library.length,
                  lastSyncedLabel: formatLastSynced(oldestSyncedAt),
                  stale: syncedAts.some((at) => isStale(at)),
                  dueAt: refreshDueAt,
                }
              : null
          }
        />
        <SourcesSection
          sources={customSources}
          mainTitleCount={mainTitleCount}
          counts={sourceCounts}
        />
        <ExclusionRulesSection
          rules={removalRules}
          sources={catalog.map((s) => ({ id: s.id, name: s.name }))}
          genres={genres}
          canSeeNsfw={isAdult}
        />
        <ContentSection
          ageRange={profile?.age_range ?? null}
          hideMature={hideMature}
          isAdult={isAdult}
        />
        <AppearanceSection
          theme={profile?.theme ?? null}
          accent={profile?.accent ?? null}
          layout={prefs?.layout ?? null}
        />
        <AboutSection />
      </div>
    </AppShell>
  );
}

import { AppShell } from "@/components/app-shell";
import {
  getAniListConnection,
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
import { findDuplicates } from "@/lib/data/duplicates";
import { getDismissedDuplicates, getLibrary } from "@/lib/data/entries";
import { getIsPro } from "@/lib/data/pro";
import { formatLastSynced } from "@/lib/sync/staleness";
import { AboutSection } from "./components/about-section";
import { AccountSection } from "./components/account-section";
import { AppearanceSection } from "./components/appearance-section";
import { ContentSection } from "./components/content-section";
import { ErrorBanner } from "./components/error-banner";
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

  const malStatus = malLinked
    ? `Connected as ${connection.mal_username}`
    : "Not connected";
  const anilistStatus = !anilistLinked
    ? "Not connected"
    : anilist.status === "needs_reauth"
      ? `${anilist.anilist_username} · connection expired`
      : `Connected as ${anilist.anilist_username}`;

  return (
    <AppShell>
      <div className="mx-auto w-full max-w-3xl">
        <h1 className="px-4 text-[34px] font-bold leading-[41px]">Settings</h1>
        <ErrorBanner error={error} />
        <AccountSection
          displayName={profile?.display_name ?? null}
          identities={identities}
          isPro={isPro}
          admin={admin}
        />
        <PasswordSection hasPassword={hasPassword} />
        <SyncSection
          mal={{ linked: malLinked, status: malStatus }}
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
        />
        <AboutSection />
      </div>
    </AppShell>
  );
}

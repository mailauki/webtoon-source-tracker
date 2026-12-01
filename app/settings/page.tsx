import Link from "next/link";
import { ChevronRight } from "lucide-react";

import { AppShell } from "@/components/app-shell";
import { AccountSync } from "@/components/settings/account-sync";
import { AniListDisconnect } from "@/components/settings/anilist-disconnect";
import { MalDisconnect } from "@/components/settings/mal-disconnect";
import { CustomSources } from "@/components/settings/custom-sources";
import { DuplicateTitles } from "@/components/settings/duplicate-titles";
import { AgeRangeForm } from "@/components/settings/age-range-form";
import { LinkedLogins } from "@/components/settings/linked-logins";
import { MatureContent } from "@/components/settings/mature-content";
import { RemovalRules } from "@/components/settings/removal-rules";
import { SetPasswordForm } from "@/components/settings/set-password-form";
import { ThemePreference } from "@/components/settings/theme-preference";
import { Group, rowClass, Section, textButtonClass } from "@/components/grouped-list";
import { ProTeaser } from "@/components/pro-teaser";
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
import { getGenres, getRemovalRules, getSources } from "@/lib/data/sources";
import { findDuplicates } from "@/lib/data/duplicates";
import { getDismissedDuplicates, getLibrary } from "@/lib/data/entries";
import { getIsPro } from "@/lib/data/pro";
import { formatLastSynced } from "@/lib/sync/staleness";
import { parseUnmatchedTitles } from "@/lib/sync/unmatched-titles";
import { cn } from "@/lib/utils";

const linkRowClass = cn(
  rowClass,
  "transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
);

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
  // The account sync needs both sides live. An expired connection on either
  // side hides it, and that side's section asks for a reconnect instead.
  const canSyncAccounts =
    connection?.status === "active" && anilist?.status === "active";

  const customSources = catalog.filter((s) => s.owner_id !== null);
  // Titles per source, from the shelf already in hand. getLibrary has screened
  // out adult titles for a viewer who hides them, so those go uncounted.
  const sourceCounts: Record<number, number> = {};
  for (const es of library.flatMap((e) => e.entry_sources)) {
    if (es.sources) sourceCounts[es.sources.id] = (sourceCounts[es.sources.id] ?? 0) + 1;
  }
  // Most-used first; ties keep the catalog's order (sort is stable).
  const otherSources = catalog
    .filter((s) => s.owner_id === null)
    .sort((a, b) => (sourceCounts[b.id] ?? 0) - (sourceCounts[a.id] ?? 0));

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
      <div className="mx-auto grid w-full max-w-3xl gap-6">
        <h1 className="px-1 text-[34px] font-bold leading-[41px]">Settings</h1>

        {error ? (
          <p role="alert" className="rounded-2xl bg-card px-4 py-3 text-[15px] text-destructive">
            {error}
          </p>
        ) : null}

        <Section title="Account" description={profile?.display_name ?? "Your account"}>
          <LinkedLogins identities={identities} />
        </Section>

        {!hasPassword ? (
          <Section
            title="Add a password"
            footer="You signed up with a social login. Setting a password gives you a second way in — and a way to recover your account."
          >
            <div className="rounded-2xl bg-card p-4">
              <SetPasswordForm />
            </div>
          </Section>
        ) : null}

        <Section
          title="Sync"
          footer={
            <>
              <p>Syncing sends your status and chapter progress to the linked accounts.</p>
              {!malLinked ? (
                <p>Searching works without MyAnimeList — connect it to add titles and sync your list.</p>
              ) : null}
            </>
          }
        >
          <Group>
            <div className={rowClass}>
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="font-semibold">MyAnimeList</span>
                <span className="text-[13px] leading-[18px] text-muted-foreground">{malStatus}</span>
              </div>
              {!malLinked && anilistLinked && !isPro ? (
                <ProTeaser feature="sync" />
              ) : (
                <Link href="/api/mal/connect" className={textButtonClass}>
                  {malLinked ? "Reconnect" : "Connect"}
                </Link>
              )}
              {malLinked ? <MalDisconnect /> : null}
            </div>
            <div className={rowClass}>
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="font-semibold">AniList</span>
                <span
                  className={cn(
                    "text-[13px] leading-[18px]",
                    anilist?.status === "needs_reauth" ? "text-destructive" : "text-muted-foreground",
                  )}
                >
                  {anilistStatus}
                </span>
              </div>
              {!anilistLinked && malLinked && !isPro ? (
                <ProTeaser feature="sync" />
              ) : (
                <Link href="/api/anilist/connect" className={textButtonClass}>
                  {anilistLinked ? "Reconnect" : "Connect"}
                </Link>
              )}
              {anilistLinked ? <AniListDisconnect /> : null}
            </div>
          </Group>
        </Section>

        {canSyncAccounts ? (
          <Section
            id="copy-between-sites"
            className="scroll-mt-24"
            title="Copy between sites"
            footer={
              <>
                <p>
                  This is the only thing that writes your library <em>out</em> to
                  the two sites. Refresh library, on the Library page, only brings
                  changes in. Copying brings both lists into agreement on status,
                  chapters, volumes and score. Titles are matched by their
                  MyAnimeList id, so one that only exists on one site is skipped —
                  and listed above, so you can add or link it there — and nothing
                  is ever deleted from either site.
                </p>
                <p>
                  A large library is copied a few hundred titles at a time, so the
                  first runs will report how many are left. Run it again until
                  none remain.
                </p>
              </>
            }
          >
            <AccountSync
              lastSyncedLabel={
                anilist.last_synced_at
                  ? formatLastSynced(anilist.last_synced_at)
                  : "Never synced"
              }
              unmatchedTitles={parseUnmatchedTitles(anilist.unmatched_titles)}
            />
          </Section>
        ) : null}

        {/* Only once both sites are in play: a duplicate is an AniList-only
            title and a MyAnimeList one, so with one site there are none. */}
        {malLinked && anilistLinked ? (
          <Section
            id="duplicates"
            className="scroll-mt-24"
            title="Possible duplicates"
            footer="Titles in your library from AniList and from MyAnimeList that share a name but aren’t linked to each other. Merging links them on both sites and keeps one entry."
          >
            <DuplicateTitles pairs={duplicates} />
          </Section>
        ) : null}

        <Section
          title="Sources"
          footer="Your own sources are private to you, and grouped under “Other” anywhere sources are aggregated."
        >
          <CustomSources
            sources={customSources}
            others={otherSources}
            counts={sourceCounts}
          />
        </Section>

        <Section
          title="Exclusion rules"
          footer="Remove every title with a status, source or genre — the ones in your library now, and any that match later."
        >
          <RemovalRules
            rules={removalRules}
            sources={catalog.map((s) => ({ id: s.id, name: s.name }))}
            genres={genres}
            canSeeNsfw={isAdult}
          />
        </Section>

        <Section
          title="Content"
          footer="MyAnimeList rates some titles as explicit or borderline. This decides whether they show up as you browse; an entry you already track stays on your list either way. Your age is a range, not a birthday — until you confirm you are 18 or over, adult titles stay hidden."
        >
          <AgeRangeForm current={profile?.age_range ?? null} />
          <Group>
            <MatureContent initialHidden={hideMature} locked={!isAdult} />
          </Group>
        </Section>

        <Section
          title="Appearance"
          footer="Saved to your account and used on every device you sign in on. The switch in the top bar changes just the device you’re on."
        >
          <Group>
            <div className={cn(rowClass, "flex-wrap justify-between")}>
              <span className="font-semibold">Theme</span>
              <ThemePreference saved={profile?.theme ?? null} />
            </div>
          </Group>
        </Section>

        <Section title="About">
          <Group>
            <Link href="/pro" className={linkRowClass}>
              <span className="flex-1 font-semibold">Pro</span>
              <span className="text-[15px] text-muted-foreground">
                {isPro ? "On" : "Get Pro"}
              </span>
              <ChevronRight aria-hidden className="size-5 text-muted-foreground" />
            </Link>
            {admin ? (
              <Link href="/admin" className={linkRowClass}>
                <span className="flex-1 font-semibold">Admin</span>
                <ChevronRight aria-hidden className="size-5 text-muted-foreground" />
              </Link>
            ) : null}
            <Link href="/privacy-policy" className={linkRowClass}>
              <span className="flex-1 font-semibold">Privacy policy</span>
              <ChevronRight aria-hidden className="size-5 text-muted-foreground" />
            </Link>
            <Link href="/terms-of-service" className={linkRowClass}>
              <span className="flex-1 font-semibold">Terms of service</span>
              <ChevronRight aria-hidden className="size-5 text-muted-foreground" />
            </Link>
          </Group>
        </Section>
      </div>
    </AppShell>
  );
}

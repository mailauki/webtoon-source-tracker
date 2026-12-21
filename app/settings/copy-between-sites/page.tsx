import Link from "next/link";

import { AppShell } from "@/components/app-shell";
import NavToolbar from "@/components/nav-toolbar";
import { Block } from "@/components/konsta";
import { Section } from "@/components/list-section";
import { AccountSync } from "./components/account-sync";
import { getAniListConnection, getMalConnection, verifySession } from "@/lib/auth/dal";
import { formatLastSynced } from "@/lib/sync/staleness";
import { parseUnmatchedTitles } from "@/lib/sync/unmatched-titles";

export const metadata = { title: "Copy between sites" };

/**
 * The MyAnimeList <-> AniList copy, pushed from Settings the way Pro is.
 * Under /settings so the Settings tab stays selected.
 */
export default async function CopyBetweenSitesPage() {
  await verifySession();
  const [mal, anilist] = await Promise.all([getMalConnection(), getAniListConnection()]);

  // The copy needs both sides live; an expired one is reconnected from Settings.
  const ready = mal?.status === "active" && anilist?.status === "active";

  return (
    <AppShell>
      <NavToolbar pageTitle="Copy between sites" back={{ href: "/settings", label: "Settings" }} />
      <div className="mx-auto w-full max-w-3xl">
        {ready ? (
          <Section
            title="Copy"
            description="Bring your MyAnimeList and AniList lists into agreement."
            footer={
              <>
                <p>
                  This is the only thing that writes your library <em>out</em> to
                  the two sites. Refresh library, in Settings, only brings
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
        ) : (
          <Block strong inset className="text-muted-foreground">
            Copying needs both MyAnimeList and AniList connected.{" "}
            <Link href="/settings" className="font-semibold text-primary">
              Connect them in Settings
            </Link>
            .
          </Block>
        )}
      </div>
    </AppShell>
  );
}

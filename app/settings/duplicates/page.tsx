import Link from "next/link";

import { AppShell } from "@/components/app-shell";
import NavToolbar from "@/components/nav-toolbar";
import { Section } from "@/components/grouped-list";
import { DuplicateTitles } from "./components/duplicate-titles";
import { getAniListConnection, getMalConnection, verifySession } from "@/lib/auth/dal";
import { findDuplicates } from "@/lib/data/duplicates";
import { getDismissedDuplicates, getLibrary } from "@/lib/data/entries";

export const metadata = { title: "Possible duplicates" };

/**
 * Library titles held twice, once from each site — pushed from Settings the
 * way Pro is. Under /settings so the Settings tab stays selected.
 */
export default async function DuplicatesPage() {
  await verifySession();
  const [mal, anilist, library, dismissed] = await Promise.all([
    getMalConnection(),
    getAniListConnection(),
    getLibrary(),
    getDismissedDuplicates(),
  ]);

  // A duplicate is an AniList-only title and a MyAnimeList one, so with one
  // site linked there are none to find.
  const bothLinked =
    mal !== null && mal.status !== "disconnected" &&
    anilist !== null && anilist.status !== "disconnected";

  return (
    <AppShell>
      <NavToolbar pageTitle="Possible duplicates" back={{ href: "/settings", label: "Settings" }} />
      <div className="mx-auto grid w-full max-w-3xl gap-6">
        <p className="px-1 text-[15px] leading-5 text-muted-foreground">
          Titles that look like one series held twice.
        </p>

        {bothLinked ? (
          <Section
            title="Titles"
            footer="Titles in your library from AniList and from MyAnimeList that share a name but aren’t linked to each other. Merging links them on both sites and keeps one entry."
          >
            <DuplicateTitles pairs={findDuplicates(library, dismissed)} />
          </Section>
        ) : (
          <p className="rounded-2xl bg-card px-4 py-3 text-[15px] text-muted-foreground">
            Duplicates come from having both MyAnimeList and AniList linked.{" "}
            <Link href="/settings" className="font-semibold text-primary">
              Connect them in Settings
            </Link>
            .
          </p>
        )}
      </div>
    </AppShell>
  );
}

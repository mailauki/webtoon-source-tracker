"use client";

import { ExternalLink } from "lucide-react";
import { List, ListItem } from "konsta/react";

import { Section } from "@/components/list-section";
import { cn } from "@/lib/utils";

/**
 * Where this title lives, and whether its progress still travels there.
 *
 * Both halves matter and neither implies the other. A title can be on a site
 * the app no longer writes to (excluded, or removed there while kept here),
 * and it can be missing from a site entirely now that the catalog holds
 * AniList-only rows. The old page showed only the links, which answered the
 * first question and left the second invisible — so a user who had turned
 * syncing off, or removed a title from one list, had nowhere to confirm it.
 *
 * Rendered as one row per site rather than a pair of badges, because the
 * useful comparison is between the two services: "MyAnimeList yes, AniList no"
 * is the fact being looked for.
 */

type SiteState = {
  name: string;
  /** Null when this site has no entry for the title at all. */
  url: string | null;
  /** Whether progress is written here. Meaningless when `url` is null. */
  syncing: boolean;
};

function siteLabel(site: SiteState): string {
  if (site.url === null) return "Not on this site";
  return site.syncing ? "Syncing" : "Not syncing";
}

/**
 * alt_titles stores the native title and the synonyms in one list, so the
 * script tells them apart: no Latin letters at all means native.
 */
// ponytail: script heuristic, store native separately if a Latin-script original ever matters
function isNativeScript(name: string): boolean {
  return !/\p{Script=Latin}/u.test(name);
}

export function EntrySyncStatus({
  malMediaId,
  anilistMediaId,
  syncToMal,
  syncToAniList,
  archived,
  releaseStatus,
  romanized,
  altTitles = [],
  action,
}: {
  malMediaId: number | null;
  anilistMediaId: number | null;
  syncToMal: boolean;
  syncToAniList: boolean;
  archived: boolean;
  /** "Ongoing", "Finished", … — MyAnimeList's publishing state, when known. */
  releaseStatus?: string | null;
  /** The canonical (usually romanized) name, when the heading shows English. */
  romanized?: string | null;
  /** Every other name: native script and synonyms. */
  altTitles?: string[];
  /** At the end of the title line: the entry page's refresh button. */
  action?: React.ReactNode;
}) {
  const sites: SiteState[] = [
    {
      name: "MyAnimeList",
      url:
        malMediaId === null
          ? null
          : `https://myanimelist.net/manga/${malMediaId}`,
      syncing: syncToMal,
    },
    {
      name: "AniList",
      url:
        anilistMediaId === null
          ? null
          : `https://anilist.co/manga/${anilistMediaId}`,
      syncing: syncToAniList,
    },
  ];

  return (
    <Section
      title="More info"
      // action={action}
      // An archived title syncs nowhere regardless of its flags, so saying
      // "not syncing" twice below without this would read as two settings
      // the user does not remember changing.
      description={archived ? "Removed from your library" : "In your library"}
    >
      <List strong inset dividers>
        {releaseStatus && (
          <ListItem title="Release status" after={releaseStatus} />
        )}
        {romanized && <ListItem title="Romanized" after={romanized} />}
        {altTitles.map((alt) => (
          <ListItem
            key={alt}
            title={isNativeScript(alt) ? "Native" : "Synonym"}
            after={alt}
          />
        ))}
        {sites.map((site) => {
          const missing = site.url === null;
          const active = !missing && site.syncing && !archived;

          return (
            <ListItem
              key={site.name}
              // A row that opens the site, or a plain one when there is no
              // entry there to open.
              link={!missing}
              href={site.url ?? undefined}
              target={site.url ? "_blank" : undefined}
              linkProps={site.url ? { rel: "noreferrer noopener" } : undefined}
              chevron={false}
              title={
                site.url ? (
                  <span className="inline-flex items-center gap-1.5">
                    {site.name}
                    <ExternalLink aria-hidden className="size-3.5 text-muted-foreground" />
                  </span>
                ) : (
                  <span className="text-muted-foreground">{site.name}</span>
                )
              }
              after={
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5",
                    active || missing ? "text-muted-foreground" : "text-destructive",
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      "size-2 rounded-full",
                      active ? "bg-green-500" : missing ? "bg-muted-foreground/30" : "bg-destructive",
                    )}
                  />
                  {archived && !missing ? "Paused" : siteLabel(site)}
                </span>
              }
            />
          );
        })}
      </List>
    </Section>
  );
}

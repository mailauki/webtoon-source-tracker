import { ExternalLink } from "lucide-react";

import { Group, rowClass, Section } from "@/components/grouped-list";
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

export function EntrySyncStatus({
  malMediaId,
  anilistMediaId,
  syncToMal,
  syncToAniList,
  archived,
  releaseStatus,
  action,
}: {
  malMediaId: number | null;
  anilistMediaId: number | null;
  syncToMal: boolean;
  syncToAniList: boolean;
  archived: boolean;
  /** "Ongoing", "Finished", … — MyAnimeList's publishing state, when known. */
  releaseStatus?: string | null;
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
      action={action}
      // An archived title syncs nowhere regardless of its flags, so saying
      // "not syncing" twice below without this would read as two settings
      // the user does not remember changing.
      description={archived ? "Removed from your library" : "In your library"}
    >
      <Group as="ul">
        {releaseStatus ? (
          <li className={rowClass}>
            <span className="flex-1 font-semibold">Release status</span>
            <span className="text-[15px] text-muted-foreground">{releaseStatus}</span>
          </li>
        ) : null}
        {sites.map((site) => {
          const missing = site.url === null;
          const active = !missing && site.syncing && !archived;

          return (
            <li key={site.name} className={cn(rowClass, "flex-wrap justify-between gap-y-1")}>
              {site.url ? (
                <a
                  href={site.url}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex items-center gap-1.5 font-semibold underline-offset-4 hover:underline"
                >
                  {site.name}
                  <ExternalLink aria-hidden className="size-3.5 text-muted-foreground" />
                </a>
              ) : (
                <span className="font-semibold text-muted-foreground">{site.name}</span>
              )}

              <span
                className={cn(
                  "inline-flex items-center gap-1.5 text-[15px]",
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
            </li>
          );
        })}
      </Group>
    </Section>
  );
}

import { ExternalLink } from "lucide-react";

import { CopyButton } from "./copy-button";
import { Button } from "@/components/ui/button";
import { anilistAltTitles } from "@/lib/anilist/catalog";
import { searchManga } from "@/lib/anilist/endpoints";
import { toMalMediaKind } from "@/lib/anilist/mapping";
import { kindsCompatible, nameKeys } from "@/lib/data/cross-search";
import { searchOtherSiteUrl } from "@/lib/sync/unmatched-titles";

type Title = {
  mal_media_id: number;
  title: string;
  title_en: string | null;
  alt_titles: string[] | null;
  mal_media_kind: string | null;
};

/**
 * The AniList entry a MyAnimeList-only title looks like, by the same strict
 * name rule as findOnMal: one hit of a compatible kind sharing a name, and
 * not already claimed by a different MyAnimeList id. Null when there is no
 * single match or AniList cannot be reached.
 */
async function findOnAniList(title: Title) {
  try {
    const hits = await searchManga(title.title.slice(0, 64), 10, {
      includeMature: true,
    });
    const keys = nameKeys({ ...title, alt_titles: title.alt_titles ?? [] });
    const matches = hits.filter((hit) => {
      const hitTitle = hit.title.english ?? hit.title.romaji ?? "";
      return (
        (hit.idMal === null || hit.idMal === title.mal_media_id) &&
        kindsCompatible(title.mal_media_kind, toMalMediaKind(hit.format, hit.countryOfOrigin)) &&
        [
          ...nameKeys({
            title: hitTitle,
            title_en: null,
            alt_titles: anilistAltTitles({ title: hitTitle, titleEn: null }, hit),
          }),
        ].some((key) => keys.has(key))
      );
    });
    return matches.length === 1 ? matches[0] : null;
  } catch (cause) {
    console.error("[entry-anilist-link] AniList search failed:", cause);
    return null;
  }
}

/**
 * For a title only MyAnimeList has: how to link it to AniList.
 *
 * AniList ties its entries to MyAnimeList by an id recorded on AniList, and
 * none of its entries records this one, so the title cannot sync to AniList.
 * This finds the AniList entry it looks like and sends the reader to edit it,
 * with the MyAnimeList id ready to paste.
 */
// ponytail: no Merge offer here; the AniList-only twin's page already has one
export async function EntryAniListLink({ title }: { title: Title }) {
  const found = await findOnAniList(title);
  const malUrl = `https://myanimelist.net/manga/${title.mal_media_id}`;

  return (
    <div className="grid gap-3">
      <div>
        <h3 className="text-sm font-semibold">Not linked to AniList</h3>
        <p className="text-sm text-muted-foreground">
          No AniList entry records this title&rsquo;s MyAnimeList id, so it
          can&rsquo;t sync to AniList. Adding the id on AniList links the two
          for everyone.
        </p>
      </div>

      {found ? (
        <p className="text-sm">
          Looks like{" "}
          <a
            href={`https://anilist.co/manga/${found.id}`}
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex items-center gap-1 font-medium underline-offset-4 hover:underline"
          >
            {found.title.english ?? found.title.romaji}
            <ExternalLink aria-hidden className="size-3" />
          </a>{" "}
          <span className="text-muted-foreground tabular-nums">#{found.id}</span>{" "}
          on AniList.
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <CopyButton value={String(title.mal_media_id)} label="MAL id" />
        <CopyButton value={malUrl} label="MAL link" />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {found ? (
          <Button asChild size="sm" variant="outline" className="rounded-pill">
            <a
              href={`https://anilist.co/edit/manga/${found.id}`}
              target="_blank"
              rel="noreferrer noopener"
            >
              <ExternalLink data-icon="inline-start" />
              Edit on AniList
            </a>
          </Button>
        ) : (
          <Button asChild size="sm" variant="outline" className="rounded-pill">
            <a
              href={searchOtherSiteUrl({
                onlyOn: "mal",
                id: title.mal_media_id,
                title: title.title,
              })}
              target="_blank"
              rel="noreferrer noopener"
            >
              <ExternalLink data-icon="inline-start" />
              Search AniList
            </a>
          </Button>
        )}
      </div>
    </div>
  );
}

import { EntryTags } from "@/components/entry-tags";
import { malGenresFor } from "@/lib/anilist/genres";
import type { AniListMediaExtras } from "@/lib/anilist/types";
import type { MalLiveDetails } from "@/lib/mal/endpoints";
import { mergeTags, type Tag } from "@/lib/data/tag-items";
import { getTagsForMalGenres } from "@/lib/data/tags";

/**
 * The title's tags, merged with the genres MyAnimeList and AniList give it
 * right now.
 *
 * The syncs already save both sites' genres as tags; this only closes the gap
 * until the next one. Genres are matched to tags by MAL genre id, whichever
 * site they came from, so a genre both sites give shows once.
 */
export async function EntryTagsWithLiveGenres({
  saved,
  extras,
  malLive,
  ...props
}: {
  titleId: number;
  saved: (Tag & { from_api: boolean })[];
  allTags: Tag[];
  suggestedTags: Tag[];
  isAdmin: boolean;
  extras: Promise<AniListMediaExtras | null>;
  malLive: Promise<MalLiveDetails | null>;
}) {
  const [media, mal] = await Promise.all([extras, malLive]);
  const live = await getTagsForMalGenres([
    ...(mal?.genres ?? []).map((genre) => genre.id),
    ...malGenresFor(media?.genres).map((genre) => genre.id),
  ]);

  return (
    <EntryTags
      {...props}
      tags={mergeTags(saved, live)}
      savedTagIds={new Set(saved.map((tag) => tag.id))}
      // What either site gives right now counts as the API's too, even
      // before a sync has marked the saved link.
      lockedTagIds={new Set([...apiTagIds(saved), ...live.map((tag) => tag.id)])}
    />
  );
}

/** The saved tags MyAnimeList or AniList put on the title. */
export function apiTagIds(tags: (Tag & { from_api: boolean })[]): Set<number> {
  return new Set(tags.filter((tag) => tag.from_api).map((tag) => tag.id));
}

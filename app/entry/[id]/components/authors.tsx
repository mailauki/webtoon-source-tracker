import { EntryAuthors } from "./entry-authors";
import type { AniListMediaExtras } from "@/lib/anilist/types";
import { mergeAuthors } from "@/lib/data/author-works";
import type { MalLiveDetails } from "@/lib/mal/endpoints";

/**
 * Who made the title, for More info: both sites' credits merged, with any
 * disagreement under the author it concerns. An AniList-only title has no
 * MyAnimeList credits to disagree with, so mergeAuthors reports none.
 */
export async function AuthorsLine({
  extras,
  malLive,
}: {
  extras: Promise<AniListMediaExtras | null>;
  malLive: Promise<MalLiveDetails | null>;
}) {
  const [media, mal] = await Promise.all([extras, malLive]);
  const { authors, mismatches } = mergeAuthors(mal?.authors ?? null, media?.staff);
  return <EntryAuthors authors={authors} mismatches={mismatches} />;
}

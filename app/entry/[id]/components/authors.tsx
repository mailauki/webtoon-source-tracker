import { AuthorCheck, EntryAuthors } from "@/components/entry-authors";
import type { AniListMediaExtras } from "@/lib/anilist/types";
import { mergeAuthors } from "@/lib/data/author-works";
import type { MalLiveDetails } from "@/lib/mal/endpoints";

/** Who made the title, for the header — both sites' credits, merged. */
export async function AuthorsLine({
  extras,
  malLive,
}: {
  extras: Promise<AniListMediaExtras | null>;
  malLive: Promise<MalLiveDetails | null>;
}) {
  const [media, mal] = await Promise.all([extras, malLive]);
  return <EntryAuthors authors={mergeAuthors(mal?.authors ?? null, media?.staff).authors} />;
}

/** Where MyAnimeList's credits and AniList's disagree. */
export async function AuthorsCheck({
  extras,
  malLive,
}: {
  extras: Promise<AniListMediaExtras | null>;
  malLive: Promise<MalLiveDetails | null>;
}) {
  const [media, mal] = await Promise.all([extras, malLive]);
  return <AuthorCheck mismatches={mergeAuthors(mal?.authors ?? null, media?.staff).mismatches} />;
}

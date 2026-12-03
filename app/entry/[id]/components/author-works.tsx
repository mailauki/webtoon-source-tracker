import { EntryAuthorWorks } from "@/components/entry-author-works";
import { getAniListConnection, hidesMatureTitles } from "@/lib/auth/dal";
import {
  authorWorks,
  mergeAuthors,
  relatedWorks,
  withMalWorks,
} from "@/lib/data/author-works";
import { getLibraryMatches } from "@/lib/data/entries";
import type { LiveDetails } from "@/lib/data/live-details";

/**
 * The authors' other works, from AniList and MyAnimeList, each linked to its
 * entry page when the reader already tracks it and offered to add when they
 * do not.
 *
 * Both ride on the title's stored live details (lib/data/live-details.ts):
 * AniList's on its extras, MyAnimeList's from Jikan.
 */
export async function AuthorWorks({
  live,
  malMediaId,
}: {
  live: Promise<LiveDetails>;
  malMediaId: number | null;
}) {
  const [{ anilist: media, mal, malWorks }, hideMature, anilistConnection] = await Promise.all([
    live,
    hidesMatureTitles(),
    getAniListConnection(),
  ]);
  const { authors } = mergeAuthors(mal?.authors ?? null, media?.staff);
  const works = withMalWorks(authorWorks(media), malWorks, malMediaId);

  const library =
    works.length === 0
      ? []
      : await getLibraryMatches({
          anilistIds: works.flatMap((work) =>
            work.anilistId === null ? [] : [work.anilistId],
          ),
          malIds: works.flatMap((work) =>
            work.malId === null ? [] : [work.malId],
          ),
        });

  return (
    <EntryAuthorWorks
      isPro
      authors={authors}
      works={relatedWorks(works, library, { hideMature })}
      anilistConnected={anilistConnection?.status === "active"}
    />
  );
}

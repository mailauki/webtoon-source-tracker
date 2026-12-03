import { AniListLinkImport } from "@/components/anilist-link-import";
import type { AniListMediaExtras } from "@/lib/anilist/types";
import { suggestSourceLinks } from "@/lib/data/anilist-links";

/** AniList's reading links, offered as URLs for the sources already attached. */
export async function AniListLinks({
  extras,
  entryId,
  attached,
}: {
  extras: Promise<AniListMediaExtras | null>;
  entryId: number;
  attached: Parameters<typeof suggestSourceLinks>[1];
}) {
  const media = await extras;
  if (!media) return null;

  return (
    <AniListLinkImport
      entryId={entryId}
      suggestions={suggestSourceLinks(media.externalLinks, attached)}
    />
  );
}

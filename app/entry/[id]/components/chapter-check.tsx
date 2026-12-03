import type { AniListMediaExtras } from "@/lib/anilist/types";
import { chapterDifference } from "@/lib/data/anilist-links";

/** Where MyAnimeList's chapter count and AniList's disagree. */
export async function ChapterCheck({
  extras,
  malChapters,
}: {
  extras: Promise<AniListMediaExtras | null>;
  malChapters: Promise<number | null>;
}) {
  const [media, mal] = await Promise.all([extras, malChapters]);
  // No AniList answer means nothing to compare against, not a difference.
  const difference = media ? chapterDifference(mal, media.chapters) : null;
  if (!difference) return null;

  return (
    <div role="status" className="grid gap-1 rounded-2xl bg-card px-4 py-3">
      <h2 className="text-sm font-semibold">Chapter counts differ</h2>
      <p className="text-sm text-muted-foreground">{difference}</p>
    </div>
  );
}

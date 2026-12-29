import Link from "next/link";

import { Block } from "@/components/konsta";

/**
 * An expired connection and titles not on AniList yet.
 *
 * On the library as well as Settings: edits push themselves in the
 * background, so an expired connection fails where nobody is looking, and
 * the shelf is where the reader will notice their progress is not reaching
 * the site. Settings leaves `anilistExpired` off, since its AniList row
 * already says so.
 */
export function LibraryNotices({
  malExpired,
  anilistExpired = false,
  anilistActive = false,
  unpushedToAniList = 0,
}: {
  malExpired: boolean;
  anilistExpired?: boolean;
  anilistActive?: boolean;
  unpushedToAniList?: number;
}) {
  return (
    <>
      {malExpired ? (
        <Block strong inset className="text-destructive">
          Your MyAnimeList connection expired.{" "}
          <Link href="/api/mal/connect" className="font-semibold text-primary">
            Reconnect
          </Link>
        </Block>
      ) : null}

      {anilistExpired ? (
        <Block strong inset className="text-destructive">
          Your AniList connection expired.{" "}
          <Link href="/api/anilist/connect" className="font-semibold text-primary">
            Reconnect
          </Link>
        </Block>
      ) : null}

      {/* Only when there is something to do about it, and only when
          AniList is actually connected — otherwise the AniList row below is
          the thing to point at, not the copy. */}
      {unpushedToAniList > 0 && anilistActive ? (
        <Block strong inset className="text-muted-foreground">
          {unpushedToAniList}{" "}
          {unpushedToAniList === 1 ? "title isn't" : "titles aren't"} on
          AniList yet. Refreshing only brings titles in —{" "}
          <Link href="/settings/copy-between-sites" className="font-semibold text-primary">
            copy them to AniList
          </Link>
          .
        </Block>
      ) : null}
    </>
  );
}

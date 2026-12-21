import Link from "next/link";

import { Block } from "@/components/konsta";

/**
 * An expired MyAnimeList connection and titles not on AniList yet. An expired
 * AniList connection and possible duplicates have their own rows under Sync.
 */
export function LibraryNotices({
  malExpired,
  anilistActive,
  unpushedToAniList,
}: {
  malExpired: boolean;
  anilistActive: boolean;
  unpushedToAniList: number;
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

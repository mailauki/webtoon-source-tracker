import Link from "next/link";

import { cn } from "@/lib/utils";

const NOTICE_CLASS = "rounded-2xl bg-card px-4 py-3 text-[15px] leading-5";

/** Expired connections, titles not on AniList yet, and possible duplicates. */
export function LibraryNotices({
  malExpired,
  anilistExpired,
  anilistActive,
  unpushedToAniList,
  duplicateCount,
}: {
  malExpired: boolean;
  anilistExpired: boolean;
  anilistActive: boolean;
  unpushedToAniList: number;
  duplicateCount: number;
}) {
  return (
    <>
      {malExpired ? (
        <p className={cn(NOTICE_CLASS, "text-destructive")}>
          Your MyAnimeList connection expired.{" "}
          <Link href="/api/mal/connect" className="font-semibold text-primary">
            Reconnect
          </Link>
        </p>
      ) : null}

      {/* Only when there is something to do about it, and only when
          AniList is actually connected — otherwise the AniList section on
          /settings is the thing to point at, not the sync. */}
      {unpushedToAniList > 0 && anilistActive ? (
        <p className={cn(NOTICE_CLASS, "text-muted-foreground")}>
          {unpushedToAniList}{" "}
          {unpushedToAniList === 1 ? "title isn't" : "titles aren't"} on
          AniList yet. Refreshing only brings titles in —{" "}
          <Link href="/settings/copy-between-sites" className="font-semibold text-primary">
            copy them to AniList
          </Link>{" "}
          from Settings.
        </p>
      ) : null}

      {duplicateCount > 0 ? (
        <p className={cn(NOTICE_CLASS, "text-muted-foreground")}>
          {duplicateCount}{" "}
          {duplicateCount === 1 ? "title may be" : "titles may be"} in your
          library twice, once from each site.{" "}
          <Link href="/settings/duplicates" className="font-semibold text-primary">
            Review
          </Link>
        </p>
      ) : null}

      {anilistExpired ? (
        <p className={cn(NOTICE_CLASS, "text-destructive")}>
          Your AniList connection expired.{" "}
          <Link href="/api/anilist/connect" className="font-semibold text-primary">
            Reconnect
          </Link>
        </p>
      ) : null}
    </>
  );
}

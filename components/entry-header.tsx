import Link from "next/link";
import { ExternalLink } from "lucide-react";

import { CoverImage } from "@/components/cover-image";
import { MarkReadButton } from "@/components/mark-read-button";
import {
  HiatusBadge,
  NoSourceBadge,
  OwnedBadge,
} from "@/components/source-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ownsEveryChapter } from "@/lib/data/chapter-ranges";
import { chapterTotal } from "@/lib/data/chapter-totals";
import { displayTitle, secondaryTitle } from "@/lib/data/display-title";
import { entryCover } from "@/lib/data/entry-cover";
import type { EntryDetail } from "@/lib/data/entries";
import { readingLink } from "@/lib/data/source-links";
import type { Tag } from "@/lib/data/tag-items";

/**
 * The entry page's header, as the design draws it: the cover at the leading
 * edge, the title, credits and format beside it, and the two things a reader
 * comes here to do — open the source, or log the next chapter.
 *
 * Status, score, progress and every source live in the grouped sections
 * below (Details, Where I read it), so the header carries only identity and
 * the state badges that need acting on.
 *
 * A grid rather than flex so the buttons can sit under the title on a wide
 * screen and run the full width under the cover on a phone, from one copy.
 */
export function EntryHeader({
  entry,
  formatTag,
  coverAction,
  authors,
  children,
}: {
  entry: EntryDetail;
  /** A control laid over the cover — the poster picker. */
  coverAction?: React.ReactNode;
  /**
   * The title's format tag (Manhwa, Novel, …), when it has one. It links to
   * its tag page.
   */
  formatTag?: Tag | null;
  /** Who made the title, streamed in from both sites. */
  authors?: React.ReactNode;
  /** The tag row, which is interactive and so cannot be built here. */
  children?: React.ReactNode;
}) {
  const title = entry.media_titles;
  const name = displayTitle(title);
  const alsoKnownAs = secondaryTitle(title);

  const sources = entry.entry_sources;
  // Every source has paused. See isOnHiatus — inlined rather than imported
  // because that helper takes a LibraryRow, and this page has an EntryDetail.
  const onHiatus = sources.length > 0 && sources.every((es) => es.is_hiatus);
  const ownedOutright = ownsEveryChapter(sources, chapterTotal(title));
  const readAt = readingLink(sources);
  const hasBadges =
    sources.length === 0 || onHiatus || ownedOutright || entry.is_rereading;

  return (
    <div className="grid gap-4">
      <div className="grid grid-cols-[110px_minmax(0,1fr)] items-end gap-x-4 gap-y-4 sm:grid-cols-[160px_minmax(0,1fr)] sm:gap-x-6 sm:gap-y-3">
        <div className="relative aspect-[5/7] overflow-hidden rounded-2xl bg-muted sm:row-span-2">
          <CoverImage
            src={entryCover(entry)}
            title={name}
            sizes="(max-width: 640px) 110px, 160px"
            preload
          />
          {coverAction}
        </div>

        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-2xl font-bold leading-[30px] sm:text-[28px] sm:leading-[34px]">
            {name}
          </h1>
          {alsoKnownAs ? (
            <p className="text-[15px] leading-5 text-muted-foreground">
              {alsoKnownAs}
            </p>
          ) : null}
          {authors}
          {formatTag ? (
            <Link
              href={`/discover/tag/${formatTag.slug}`}
              className="w-fit text-[15px] leading-5 text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              {formatTag.name}
            </Link>
          ) : title.mal_media_kind ? (
            // No format tag to link to (retired, or a kind with none): the
            // kind itself, as plain text.
            <p className="text-[15px] leading-5 capitalize text-muted-foreground">
              {title.mal_media_kind.replace("_", " ")}
            </p>
          ) : null}
          {hasBadges ? (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              {sources.length === 0 ? <NoSourceBadge /> : null}
              {onHiatus ? <HiatusBadge /> : null}
              {ownedOutright ? <OwnedBadge /> : null}
              {entry.is_rereading ? (
                <Badge variant="outline" className="rounded-pill">
                  Rereading
                </Badge>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="col-span-2 flex flex-col gap-2 sm:col-span-1 sm:col-start-2 sm:flex-row sm:flex-wrap sm:gap-3">
          {readAt ? (
            <Button
              asChild
              className="h-11 rounded-[10px] px-5 text-[17px] font-semibold"
            >
              <a href={readAt.url!} target="_blank" rel="noopener noreferrer">
                Open {readAt.sources!.name}
                <ExternalLink aria-hidden />
              </a>
            </Button>
          ) : null}
          <MarkReadButton entry={entry} />
        </div>
      </div>

      {children}
    </div>
  );
}

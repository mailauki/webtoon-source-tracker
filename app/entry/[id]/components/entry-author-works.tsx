"use client";

import { EntryCard } from "@/components/entry-card";
import { Section as ListSection } from "@/components/list-section";
import { ProTeaser } from "@/components/pro-teaser";
import type { MergedAuthor, RelatedWork } from "@/lib/data/author-works";
import { workView } from "@/lib/data/entry-view";

/**
 * "More from this author": the other titles the title's authors made.
 *
 * A title the reader tracks opens its entry page; anything else can be added
 * from here, the same as from a discover shelf. The works come from AniList
 * and MyAnimeList (see lib/data/author-works.ts), so a title nobody here
 * tracks still shows.
 *
 * Pro. Without it the section is only the teaser, and the page never asks
 * AniList for the works it would have shown.
 */
export function EntryAuthorWorks(
  props:
    | { isPro: false }
    | {
        isPro: true;
        authors: MergedAuthor[];
        works: RelatedWork[];
        /** Whether a title only AniList has can be added, or only connected. */
        anilistConnected: boolean;
      },
) {
  if (!props.isPro) {
    return (
      <Section heading="More from the author">
        <ProTeaser feature="authors" />
      </Section>
    );
  }

  const { authors, works, anilistConnected } = props;
  // Neither site credits an author for this title (or neither could be
  // reached): there is nobody to name, and "nothing else by nobody" says
  // nothing.
  if (authors.length === 0) return null;

  const tracked = works.filter((work) => work.entryId !== null).length;

  return (
    <Section
      heading={
        authors.length <= 2
          ? `More from ${authors.map((author) => author.name).join(" & ")}`
          : "More from the authors"
      }
    >
      <p className="text-sm text-muted-foreground">
        {works.length === 0
          ? "Nothing else of theirs on MyAnimeList or AniList."
          : tracked > 0
            ? `${tracked} in your library.`
            : "None in your library yet."}
      </p>

      {works.length > 0 ? (
        <ul className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2">
          {works.map((work) => (
            <li key={work.anilistId ?? `mal-${work.malId}`} className="w-[150px] shrink-0 snap-start sm:w-[180px]">
              {/* No tracked row, so the menu, sheet and dialog never mount:
                  isPro only gates them. */}
              <EntryCard view={workView(work)} isPro anilistConnected={anilistConnected} />
            </li>
          ))}
        </ul>
      ) : null}
    </Section>
  );
}

function Section({
  heading,
  children,
}: {
  heading: string;
  children: React.ReactNode;
}) {
  return (
    // Anchored like #sources and #collections, so /entry/[id]#authors lands here.
    <ListSection id="authors" title={heading}>
      <div className="grid gap-3 px-4">{children}</div>
    </ListSection>
  );
}

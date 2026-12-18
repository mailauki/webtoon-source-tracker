"use client";

import { ListItem } from "konsta/react";

import type { AuthorMismatch, MergedAuthor } from "@/lib/data/author-works";

/**
 * The row label for one author's credits. MAL splits "Story" and "Art" into
 * separate credits and AniList writes "Story & Art", "Art (ch 1-40)" or
 * "Original Creator", so the parts are read out of every credit. Null when
 * none of them is a writing or drawing credit.
 */
export function creditLabel(roles: string[]): string | null {
  const parts = roles.flatMap((role) =>
    role
      .replace(/\(.*?\)/g, "")
      .split(/&|,|\//)
      .map((part) => part.trim().toLowerCase()),
  );
  const story = parts.includes("story");
  const art = parts.includes("art") || parts.includes("illustration");
  if (story && art) return "Story & Art";
  if (story) return "Story";
  if (art) return "Art";
  if (parts.some((part) => part.startsWith("original"))) return "Original Story";
  return null;
}

/**
 * More info's author rows: who made the title, as MyAnimeList and AniList
 * credit them together (see mergeAuthors), labelled by credit.
 *
 * Each name links to that person's page on MyAnimeList where it has one, else
 * on AniList — where the rest of their work is listed. Where the two sites
 * spell the name differently, the other spelling is on hover: it is the same
 * person, so it is not a disagreement worth the note below, but it is how
 * AniList will list them. Where the sites' credits do disagree, that is said
 * under the author's row. Renders nothing when neither site credits anyone.
 */
export function EntryAuthors({
  authors,
  mismatches = [],
}: {
  authors: MergedAuthor[];
  /** Where the sites' credits disagree, shown under that author's row. */
  mismatches?: AuthorMismatch[];
}) {
  if (authors.length === 0) return null;

  return authors.map((author) => {
    const label = creditLabel(author.roles);
    const mismatch = mismatches.find((m) => m.name === author.name);
    const url = author.mal?.url ?? author.anilist?.url ?? null;
    const alsoSpelled =
      author.matchedOn === "spelling" && author.anilist
        ? `Spelled ${author.anilist.name} on AniList`
        : undefined;
    return label ? (
      <ListItem
        key={author.key}
        title={label}
        footer={mismatch ? mismatchText(mismatch) : undefined}
        after={
          url ? (
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              title={alsoSpelled}
              className="underline-offset-4 hover:underline"
            >
              {author.name}
            </a>
          ) : (
            <span title={alsoSpelled}>{author.name}</span>
          )
        }
      />
    ) : null;
  });
}

const SITE_NAMES = { mal: "MyAnimeList", anilist: "AniList" } as const;

/** Where the two sites' credits for this author disagree, in a sentence. */
function mismatchText(mismatch: AuthorMismatch): string {
  return mismatch.kind === "missing"
    ? `Credited on ${SITE_NAMES[mismatch.creditedBy]} only.`
    : `${mismatch.mal} on MyAnimeList, ${mismatch.anilist} on AniList.`;
}

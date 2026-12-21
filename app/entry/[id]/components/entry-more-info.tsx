"use client";

import type { ReactNode } from "react";
import { List, ListGroup, ListItem } from "konsta/react";

import { Section } from "@/components/list-section";

/**
 * alt_titles stores the native title and the synonyms in one list, so the
 * script tells them apart: no Latin letters at all means native.
 */
// ponytail: script heuristic, store native separately if a Latin-script original ever matters
function isNativeScript(name: string): boolean {
  return !/\p{Script=Latin}/u.test(name);
}

/**
 * Who made the title, its release status, and every name it goes by besides
 * the heading.
 */
export function EntryMoreInfo({
  releaseStatus,
  romanized,
  altTitles = [],
  authors,
}: {
  /** "Ongoing", "Finished", … — MyAnimeList's publishing state, when known. */
  releaseStatus?: string | null;
  /** The canonical (usually romanized) name, when the heading shows English. */
  romanized?: string | null;
  /** Every other name: native script and synonyms. */
  altTitles?: string[];
  /** The author rows, streamed in once both sites have answered. */
  authors?: ReactNode;
}) {
  if (!authors && !releaseStatus && !romanized && altTitles.length === 0) {
    return null;
  }

  return (
    <Section title="More info">
      <List strong inset dividers>
        {releaseStatus && (
          <ListItem title="Release status" after={releaseStatus} />
        )}
        {authors && (
          <ListGroup>
            <ListItem title="Authors" groupTitle />
            {authors}
          </ListGroup>
        )}
        {(romanized || altTitles.length > 0) && (
          <ListGroup>
            <ListItem title="Alternative Titles" groupTitle />
            {romanized && <ListItem title="Romanized" after={romanized} />}
            {altTitles.map((alt) => (
              <ListItem
                key={alt}
                title={isNativeScript(alt) ? "Native" : "Synonym"}
                after={<span className="w-sm text-right text-balance max-sm:w-xs">{alt}</span>}
              />
            ))}
          </ListGroup>
        )}
      </List>
    </Section>
  );
}

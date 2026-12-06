import type { CollectionTarget } from "@/lib/data/collection-items";
import type { Source } from "@/lib/data/rank-sources";

export const SOURCE_FLAGS = [
  "isPrimary",
  "isOfficial",
  "isPaid",
  "isHiatus",
  "isOwned",
] as const;
export type SourceFlag = (typeof SOURCE_FLAGS)[number];

/** What select mode knows about one picked title. */
export type PickFacts = {
  titleId: number;
  status: string;
  score: number;
  sources: ({ id: number } & Record<SourceFlag, boolean>)[];
};

export type BulkOptions = {
  statuses: string[];
  scores: number[];
  addSources: Source[];
  /** Sources at least one pick has: the ones Remove and Edit can act on. */
  heldSources: Source[];
  collections: CollectionTarget[];
  /** For a held source: which of Yes / No would change at least one pick. */
  flagChoices: (sourceId: number) => Record<SourceFlag, { yes: boolean; no: boolean }>;
};

const SCORES = [10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0];

/**
 * The bulk edits that would change at least one picked title.
 *
 * Built from the picks themselves rather than the filter: a filter on
 * "Reading" or on a source shows up here as every pick sharing it, and a
 * hand-picked set narrows the same way. An option every pick already has is
 * left out; one no pick has (removing a source) is too. A pick with nothing
 * known about it narrows nothing, so every option stays.
 */
export function bulkOptions(
  picks: (PickFacts | undefined)[],
  statusValues: string[],
  sources: Source[],
  collections: CollectionTarget[],
): BulkOptions {
  const known = picks.filter((p): p is PickFacts => !!p);
  const all = known.length === picks.length;
  const every = (test: (p: PickFacts) => boolean) => all && known.every(test);
  const some = (test: (p: PickFacts) => boolean) => !all || known.some(test);
  const has = (p: PickFacts, id: number) => p.sources.find((s) => s.id === id);

  return {
    statuses: statusValues.filter((v) => !every((p) => p.status === v)),
    scores: SCORES.filter((n) => !every((p) => p.score === n)),
    addSources: sources.filter((s) => !every((p) => !!has(p, s.id))),
    heldSources: sources.filter((s) => some((p) => !!has(p, s.id))),
    collections: collections.filter(
      (c) => !every((p) => c.titleIds.includes(p.titleId)),
    ),
    flagChoices: (sourceId) => {
      const holders = known.filter((p) => has(p, sourceId));
      const rows = holders.map((p) => has(p, sourceId)!);
      const choices = Object.fromEntries(
        SOURCE_FLAGS.map((flag) => [
          flag,
          {
            yes: !all || rows.some((r) => !r[flag]),
            no: !all || rows.some((r) => r[flag]),
          },
        ]),
      ) as Record<SourceFlag, { yes: boolean; no: boolean }>;
      // A title's only source stays its primary, so "No" needs a pick with
      // more than one source that has this one as primary.
      choices.isPrimary.no = !all || holders.some(
        (p) => p.sources.length > 1 && has(p, sourceId)!.isPrimary,
      );
      return choices;
    },
  };
}

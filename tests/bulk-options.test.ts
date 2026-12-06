import { expect, it } from "vitest";

import { bulkOptions, type PickFacts } from "@/lib/data/bulk-options";
import type { Source } from "@/lib/data/rank-sources";

const src = (id: number) => ({ id, name: `S${id}` }) as Source;
const flags = { isPrimary: false, isOfficial: true, isPaid: false, isHiatus: false, isOwned: false };
const pick = (titleId: number, sourceIds: number[], status = "reading", score = 0): PickFacts => ({
  titleId,
  status,
  score,
  sources: sourceIds.map((id) => ({ id, ...flags })),
});

const STATUSES = ["reading", "completed"];
const SOURCES = [src(1), src(2), src(3)];
const COLLECTIONS = [
  { id: 10, name: "Both", titleIds: [100, 200] },
  { id: 11, name: "One", titleIds: [100] },
];

it("drops what every pick already has and what no pick has", () => {
  const o = bulkOptions(
    [pick(100, [1, 2], "reading", 8), pick(200, [1], "reading", 8)],
    STATUSES,
    SOURCES,
    COLLECTIONS,
  );
  expect(o.statuses).toEqual(["completed"]);
  expect(o.scores).not.toContain(8);
  expect(o.addSources.map((s) => s.id)).toEqual([2, 3]);
  expect(o.heldSources.map((s) => s.id)).toEqual([1, 2]);
  expect(o.collections.map((c) => c.id)).toEqual([11]);
  // Every pick's S1 is official and unpaid.
  expect(o.flagChoices(1).isOfficial).toEqual({ yes: false, no: true });
  expect(o.flagChoices(1).isPaid).toEqual({ yes: true, no: false });
});

it("narrows nothing when a pick is unknown", () => {
  const o = bulkOptions([pick(100, [1]), undefined], STATUSES, SOURCES, COLLECTIONS);
  expect(o.statuses).toEqual(STATUSES);
  expect(o.addSources).toHaveLength(3);
  expect(o.heldSources).toHaveLength(3);
  expect(o.flagChoices(1).isOfficial).toEqual({ yes: true, no: true });
});

it("offers no 'not primary' for a source that is a title's only one", () => {
  const sole = (titleId: number) => ({
    ...pick(titleId, [1]),
    sources: [{ id: 1, ...flags, isPrimary: true }],
  });
  expect(bulkOptions([sole(100), sole(200)], STATUSES, SOURCES, []).flagChoices(1).isPrimary)
    .toEqual({ yes: false, no: false });

  // One pick has a second source, so it can stop being primary there.
  const two: PickFacts = {
    ...pick(300, [1, 2]),
    sources: [
      { id: 1, ...flags, isPrimary: true },
      { id: 2, ...flags },
    ],
  };
  expect(bulkOptions([sole(100), two], STATUSES, SOURCES, []).flagChoices(1).isPrimary.no)
    .toBe(true);
});

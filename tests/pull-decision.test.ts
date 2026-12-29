import { describe, expect, it } from "vitest";

import { pullDecision } from "@/lib/sync/sync-list";

/**
 * Last write wins between an edit made here and one made on MyAnimeList, and
 * a title the pull archived comes back when it reappears there.
 */
describe("pullDecision", () => {
  const EDIT = "2026-12-10T12:00:00.000Z";
  const BEFORE = "2026-12-10T11:00:00.000Z";
  const AFTER = "2026-12-10T13:00:00.000Z";
  const plain = { pending_sync_at: null, archived_at: null, sync_to_mal: true };

  it("takes MyAnimeList's progress for an ordinary row", () => {
    expect(pullDecision(plain, BEFORE)).toBe("take");
  });

  it("keeps an unpushed edit over an older MyAnimeList change", () => {
    expect(pullDecision({ ...plain, pending_sync_at: EDIT }, BEFORE)).toBe("hold");
  });

  it("drops an unpushed edit for a newer one made on MyAnimeList", () => {
    expect(pullDecision({ ...plain, pending_sync_at: EDIT }, AFTER)).toBe("take");
  });

  it("keeps an unpushed edit when MyAnimeList gives no time", () => {
    expect(pullDecision({ ...plain, pending_sync_at: EDIT }, null)).toBe("hold");
  });

  it("revives a removed title changed on MyAnimeList since", () => {
    expect(pullDecision({ ...plain, archived_at: EDIT }, AFTER)).toBe("revive");
  });

  it("leaves a removed title removed otherwise", () => {
    expect(pullDecision({ ...plain, archived_at: EDIT }, BEFORE)).toBe("hold");
    expect(pullDecision({ ...plain, archived_at: EDIT }, null)).toBe("hold");
  });

  it("never writes a title excluded from MyAnimeList", () => {
    expect(pullDecision({ ...plain, sync_to_mal: false }, AFTER)).toBe("hold");
  });
});

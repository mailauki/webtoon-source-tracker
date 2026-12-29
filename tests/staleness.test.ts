import { afterEach, describe, expect, it, vi } from "vitest";

import { countUnsynced, formatLastSynced, isStale, nextRefreshDue } from "@/lib/sync/staleness";

const minutesAgo = (n: number) =>
  new Date(Date.now() - n * 60_000).toISOString();

afterEach(() => vi.useRealTimers());

describe("isStale", () => {
  it("counts never-synced as stale", () => {
    expect(isStale(null)).toBe(true);
  });

  it("is false inside the threshold and true outside it", () => {
    expect(isStale(minutesAgo(30), 60)).toBe(false);
    expect(isStale(minutesAgo(90), 60)).toBe(true);
  });

  // The comparison is strictly greater-than, so the threshold itself is fresh.
  it("treats the exact threshold as fresh", () => {
    vi.useFakeTimers();
    const now = new Date("2026-08-21T12:00:00Z");
    vi.setSystemTime(now);
    const exactly60 = new Date(now.getTime() - 60 * 60_000).toISOString();
    expect(isStale(exactly60, 60)).toBe(false);
  });
});

describe("formatLastSynced", () => {
  it("names the never-synced case rather than showing a duration", () => {
    expect(formatLastSynced(null)).toBe("Never synced");
  });

  it("scales the unit with the elapsed time", () => {
    expect(formatLastSynced(minutesAgo(0))).toBe("Synced just now");
    expect(formatLastSynced(minutesAgo(5))).toBe("Synced 5m ago");
    expect(formatLastSynced(minutesAgo(3 * 60))).toBe("Synced 3h ago");
    expect(formatLastSynced(minutesAgo(2 * 24 * 60))).toBe("Synced 2d ago");
  });
});

describe("nextRefreshDue", () => {
  it("is never due with nothing to pull from", () => {
    expect(nextRefreshDue([])).toBeNull();
  });

  it("is due now when any site has never synced", () => {
    expect(nextRefreshDue([minutesAgo(5), null], 60)).toBe(0);
  });

  // One refresh pulls from every site, so the first to go stale decides.
  it("follows the earliest site to go stale", () => {
    const older = "2026-08-21T10:00:00.000Z";
    const newer = "2026-08-21T11:30:00.000Z";
    expect(nextRefreshDue([newer, older], 60)).toBe(
      new Date("2026-08-21T11:00:00.000Z").getTime(),
    );
  });
});

describe("countUnsynced", () => {
  const now = Date.parse("2026-12-28T12:00:00Z");

  it("gives a fresh edit a minute to push itself", () => {
    expect(countUnsynced([{ pending_sync_at: "2026-12-28T11:59:30Z", anilist_pending_at: null }], now)).toBe(0);
  });

  it("counts an edit that has sat pending", () => {
    expect(countUnsynced([{ pending_sync_at: "2026-12-28T11:50:00Z", anilist_pending_at: null }], now)).toBe(1);
  });

  it("counts a failed AniList mirror at once", () => {
    expect(countUnsynced([{ pending_sync_at: null, anilist_pending_at: "2026-12-28T11:59:59Z" }], now)).toBe(1);
  });
});

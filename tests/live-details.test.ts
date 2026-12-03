import { beforeEach, describe, expect, it, vi } from "vitest";

const after = vi.fn();
const getMediaExtras = vi.fn();
const getMalLiveDetails = vi.fn();
const getPersonManga = vi.fn();
const update = vi.fn();

vi.mock("next/server", () => ({ after: (fn: () => unknown) => after(fn) }));
vi.mock("@/lib/anilist/endpoints", () => ({
  getMediaExtras: (...args: unknown[]) => getMediaExtras(...args),
}));
vi.mock("@/lib/mal/endpoints", () => ({
  getMalLiveDetails: (...args: unknown[]) => getMalLiveDetails(...args),
}));
vi.mock("@/lib/mal/jikan", () => ({
  getPersonManga: (...args: unknown[]) => getPersonManga(...args),
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: () => ({
      update: (row: unknown) => {
        update(row);
        return { eq: async () => ({ error: null }) };
      },
    }),
  }),
}));

import { readLiveDetails } from "@/lib/data/live-details";

const title = { id: 1, mal_media_id: 10, anilist_media_id: 20 };
const stored = { anilist: null, mal: { numChapters: 5, genres: [], pictures: [], authors: [] }, malWorks: [] };

beforeEach(() => {
  after.mockReset();
  update.mockReset();
  getMediaExtras.mockReset();
  getMalLiveDetails.mockReset();
  getPersonManga.mockReset().mockResolvedValue([]);
});

describe("readLiveDetails", () => {
  it("serves a fresh stored copy without asking any site", async () => {
    const result = await readLiveDetails({
      ...title,
      live_details: stored,
      live_details_at: new Date().toISOString(),
    });

    expect(result).toEqual(stored);
    expect(after).not.toHaveBeenCalled();
    expect(getMediaExtras).not.toHaveBeenCalled();
  });

  it("serves a day-old copy at once and refreshes it after the response", async () => {
    const result = await readLiveDetails({
      ...title,
      live_details: stored,
      live_details_at: new Date(Date.now() - 25 * 3_600_000).toISOString(),
    });

    expect(result).toEqual(stored);
    expect(after).toHaveBeenCalledOnce();
  });

  it("fetches and stores on the first read, always with the authors' works", async () => {
    getMediaExtras.mockResolvedValue({ chapters: 7 });
    getMalLiveDetails.mockResolvedValue(stored.mal);

    const result = await readLiveDetails(title);

    expect(getMediaExtras).toHaveBeenCalledWith(expect.objectContaining({ withWorks: true }));
    expect(result.anilist).toEqual({ chapters: 7 });
    expect(update).toHaveBeenCalledOnce();
  });

  // Both sites down must not replace what is stored with nothing.
  it("stores nothing when neither site answers", async () => {
    getMediaExtras.mockResolvedValue(null);
    getMalLiveDetails.mockResolvedValue(null);

    const result = await readLiveDetails(title);

    expect(result).toEqual({ anilist: null, mal: null, malWorks: [] });
    expect(update).not.toHaveBeenCalled();
  });
});

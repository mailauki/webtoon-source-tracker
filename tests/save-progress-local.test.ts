import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Local-first progress: the entry page saves to the library and marks the row
 * pending; Sync pushes it. These pin the three rules that keep an unsynced
 * edit from being lost — the mark, the push sending the local values, and an
 * immediate save carrying them rather than letting MyAnimeList's echo
 * overwrite them — plus the guard that leaves a newer edit pending.
 */

const { updateListStatus, mirrorToAniList } = vi.hoisted(() => ({
  updateListStatus: vi.fn(),
  mirrorToAniList: vi.fn(async () => "saved"),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
const { after } = vi.hoisted(() => ({ after: vi.fn() }));
vi.mock("next/server", () => ({ after }));
vi.mock("@/lib/mal/client", () => ({ MalClient: class {} }));
vi.mock("@/lib/mal/endpoints", () => ({ updateListStatus }));
vi.mock("@/lib/anilist/mirror", () => ({
  mirrorToAniList,
  describeMirror: () => null,
}));
vi.mock("@/lib/entries/removal-rules", () => ({
  enforceRemovalRules: vi.fn(async () => undefined),
}));

import {
  buildPatch,
  pushAllPending,
  pushProgress,
  saveProgress,
  saveProgressLocal,
} from "@/lib/progress/save-progress";

type Row = Record<string, unknown>;
type Write = { fields: Row; filters: [string, string, unknown][] };

/** Just enough of a Supabase client for one user_entries row and the connections. */
function fakeSupabase(
  row: Row,
  connections: Record<string, Row | null> = {
    mal_connections: { status: "active" },
    anilist_connections: null,
  },
) {
  const writes: Write[] = [];
  const connection = (table: string) => ({
    select: () => {
      const q = {
        eq: () => q,
        maybeSingle: async () => ({ data: connections[table], error: null }),
      };
      return q;
    },
  });
  const client = {
    from: (table: string) => table.endsWith("_connections") ? connection(table) : ({
      select: () => {
        // The single-row read (maybeSingle), or the pending list (awaited).
        const q = {
          eq: () => q,
          is: () => q,
          not: () => q,
          or: () => q,
          maybeSingle: async () => ({ data: row, error: null }),
          then: (resolve: (r: { data: Row[]; error: null }) => unknown) =>
            resolve({ data: row.pending_sync_at ? [{ id: row.id }] : [], error: null }),
        };
        return q;
      },
      update: (fields: Row) => {
        const write: Write = { fields, filters: [] };
        writes.push(write);
        const q = {
          eq: (column: string, value: unknown) => (write.filters.push(["eq", column, value]), q),
          is: (column: string, value: unknown) => (write.filters.push(["is", column, value]), q),
          then: (resolve: (r: { error: null }) => unknown) => resolve({ error: null }),
        };
        return q;
      },
    }),
  };
  return { supabase: client as never, writes };
}

const PENDING = "2026-12-18T12:00:00+00:00";

function row(over: Row = {}): Row {
  return {
    id: 7,
    user_id: "user-1",
    list_status: "on_hold",
    num_chapters_read: 12,
    score: 8,
    pending_sync_at: null,
    sync_to_mal: true,
    sync_to_anilist: false,
    media_titles: { id: 1, mal_media_id: 99, anilist_media_id: null, num_chapters: 100 },
    ...over,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  updateListStatus.mockImplementation(async (_client, _id, patch) => ({
    status: patch.status ?? "reading",
    num_chapters_read: patch.num_chapters_read ?? 0,
    num_volumes_read: 0,
    score: patch.score ?? 0,
    is_rereading: false,
    updated_at: null,
  }));
});

describe("saving locally", () => {
  it("writes the library only and marks the row pending", async () => {
    const { supabase, writes } = fakeSupabase(row());

    const result = await saveProgressLocal(supabase, "user-1", { entryId: 7, score: 9 });

    expect(result).toEqual({ ok: true, message: "Saved." });
    // Pushed once the reply has gone, not before it.
    expect(updateListStatus).not.toHaveBeenCalled();
    expect(after).toHaveBeenCalledOnce();
    expect(writes).toHaveLength(1);
    expect(writes[0].fields).toMatchObject({ score: 9 });
    expect(writes[0].fields.pending_sync_at).toEqual(expect.any(String));
  });

  it("leaves a row unmarked when none of its sites is connected", async () => {
    const { supabase, writes } = fakeSupabase(row(), {
      mal_connections: { status: "disconnected" },
      anilist_connections: null,
    });

    const result = await saveProgressLocal(supabase, "user-1", { entryId: 7, score: 9 });

    expect(result).toEqual({ ok: true, message: "Saved." });
    expect(writes[0].fields.pending_sync_at).toBeNull();
    expect(after).not.toHaveBeenCalled();
  });

  it("leaves a row with nowhere to sync unmarked", async () => {
    const { supabase, writes } = fakeSupabase(row({ sync_to_mal: false }));

    await saveProgressLocal(supabase, "user-1", { entryId: 7, score: 9 });

    expect(writes[0].fields.pending_sync_at).toBeNull();
  });

  it("refuses another user's row", async () => {
    const { supabase, writes } = fakeSupabase(row({ user_id: "someone-else" }));

    const result = await saveProgressLocal(supabase, "user-1", { entryId: 7, score: 9 });

    expect(result?.ok).toBe(false);
    expect(writes).toHaveLength(0);
  });
});

describe("pushing", () => {
  it("does nothing for a row with no unsynced edit", async () => {
    const { supabase } = fakeSupabase(row());

    expect(await pushProgress(supabase, "user-1", 7)).toEqual({
      ok: true,
      message: "Already synced.",
    });
    expect(updateListStatus).not.toHaveBeenCalled();
  });

  it("sends the local values and clears the mark only if no newer edit landed", async () => {
    const { supabase, writes } = fakeSupabase(row({ pending_sync_at: PENDING }));

    const result = await pushProgress(supabase, "user-1", 7);

    expect(result?.ok).toBe(true);
    expect(updateListStatus).toHaveBeenCalledWith(expect.anything(), 99, {
      status: "on_hold",
      num_chapters_read: 12,
      score: 8,
    });
    expect(writes[0].fields.pending_sync_at).toBeNull();
    expect(writes[0].filters).toContainEqual(["eq", "pending_sync_at", PENDING]);
  });
});

describe("an immediate save on a pending row", () => {
  it("carries the unsynced fields, so MyAnimeList's echo can't overwrite them", async () => {
    const { supabase } = fakeSupabase(row({ pending_sync_at: PENDING }));

    await saveProgress(supabase, "user-1", { entryId: 7, numChaptersRead: 13 });

    expect(updateListStatus).toHaveBeenCalledWith(expect.anything(), 99, {
      status: "on_hold",
      num_chapters_read: 13,
      score: 8,
    });
  });

  it("sends only its own field on a row with nothing pending", async () => {
    const { supabase, writes } = fakeSupabase(row());

    await saveProgress(supabase, "user-1", { entryId: 7, numChaptersRead: 13 });

    expect(updateListStatus).toHaveBeenCalledWith(expect.anything(), 99, {
      num_chapters_read: 13,
    });
    expect(writes[0].filters).toContainEqual(["is", "pending_sync_at", null]);
  });
});

describe("syncing every unsynced title", () => {
  it("pushes each pending title and says how many", async () => {
    const { supabase, writes } = fakeSupabase(row({ pending_sync_at: PENDING }));

    expect(await pushAllPending(supabase, "user-1")).toEqual({
      ok: true,
      message: "Synced 1 title.",
    });
    expect(updateListStatus).toHaveBeenCalledOnce();
    expect(writes[0].fields.pending_sync_at).toBeNull();
  });

  it("reports what was left when a push fails", async () => {
    updateListStatus.mockRejectedValueOnce(new Error("bad request"));
    const { supabase } = fakeSupabase(row({ pending_sync_at: PENDING }));

    const result = await pushAllPending(supabase, "user-1");

    expect(result?.ok).toBe(false);
    expect(result).toMatchObject({ error: expect.stringMatching(/^Synced 0 of 1\. /) });
  });
});

describe("an expired connection", () => {
  it("says where to reconnect", async () => {
    const { MalAuthError } = await import("@/lib/mal/errors");
    updateListStatus.mockRejectedValueOnce(new MalAuthError("expired"));
    const { supabase, writes } = fakeSupabase(row({ pending_sync_at: PENDING }));

    expect(await pushProgress(supabase, "user-1", 7)).toMatchObject({
      ok: false,
      needsReauth: true,
      reconnect: "/api/mal/connect",
    });
    // Nothing written, so the edit stays waiting for the next Sync.
    expect(writes).toHaveLength(0);
  });
});

describe("a relative chapter edit", () => {
  const title = { num_chapters_read: 12, media_titles: { num_chapters: 14 } };

  it("adds to the stored count, not the sender's", () => {
    expect(buildPatch(title, { increment: 1 })).toEqual({ num_chapters_read: 13 });
  });

  it("stops at the last chapter, and completes the title there", () => {
    expect(buildPatch(title, { increment: 5 })).toEqual({
      num_chapters_read: 14,
      status: "completed",
    });
  });

  it("never goes below zero", () => {
    expect(buildPatch(title, { increment: -50 })).toEqual({ num_chapters_read: 0 });
  });

  it("gives way to a typed number", () => {
    expect(buildPatch(title, { numChaptersRead: 3, increment: 1 })).toEqual({
      num_chapters_read: 3,
    });
  });

  it("is uncapped on an ongoing series", () => {
    expect(
      buildPatch({ num_chapters_read: 12, media_titles: { num_chapters: null } }, { increment: 1 }),
    ).toEqual({ num_chapters_read: 13 });
  });
});

describe("an AniList mirror that fails", () => {
  it("is remembered on the row after a MyAnimeList save", async () => {
    mirrorToAniList.mockResolvedValueOnce("failed");
    const { supabase, writes } = fakeSupabase(row({ pending_sync_at: PENDING, sync_to_anilist: true }));

    await pushProgress(supabase, "user-1", 7);

    expect(writes.at(-1)?.fields.anilist_pending_at).toEqual(expect.any(String));
  });

  it("is retried alone, with no MyAnimeList call", async () => {
    const { supabase, writes } = fakeSupabase(
      row({ anilist_pending_at: PENDING, sync_to_anilist: true }),
    );

    expect(await pushProgress(supabase, "user-1", 7)).toEqual({
      ok: true,
      message: "Already synced.",
    });
    expect(updateListStatus).not.toHaveBeenCalled();
    expect(mirrorToAniList).toHaveBeenCalledOnce();
    expect(writes.at(-1)?.fields).toEqual({ anilist_pending_at: null });
  });
});

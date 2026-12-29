import { beforeEach, describe, expect, it, vi } from "vitest";

const { saveProgressLocally } = vi.hoisted(() => ({
  saveProgressLocally: vi.fn<(prev: unknown, formData: FormData) => Promise<{ ok: true; message: string }>>(
    async () => ({ ok: true, message: "Saved." }),
  ),
}));
vi.mock("@/app/actions/progress", () => ({ saveProgressLocally }));

import {
  applyEdit,
  claimOutbox,
  enqueue,
  flushOutbox,
  outboxItems,
  overlay,
  saveProgressEdit,
} from "@/lib/progress/outbox";

/**
 * Progress edits made offline: kept on the device, shown as if saved, and
 * sent in order once the connection is back. These pin that they survive in
 * storage, that an increment adds to the stored count, and that another
 * reader's queued edits are never sent into this library.
 */

// The environment's own localStorage is Node's, which lacks parts of the Web
// Storage API (see tests/theme-choice.test.tsx).
const items = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (key: string) => items.get(key) ?? null,
  setItem: (key: string, value: string) => void items.set(key, String(value)),
  removeItem: (key: string) => void items.delete(key),
});

let reader = 0;
beforeEach(() => {
  vi.clearAllMocks();
  // A new reader each test, which empties the outbox.
  claimOutbox(`reader-${++reader}`);
});

const row = { id: 7, num_chapters_read: 10, list_status: "reading", score: 0 };

describe("applyEdit", () => {
  it("adds an increment, capped at the last chapter, completing the title there", () => {
    expect(applyEdit(row, { increment: "1" }, 12)).toMatchObject({ num_chapters_read: 11 });
    expect(applyEdit(row, { increment: "5" }, 12)).toMatchObject({
      num_chapters_read: 12,
      list_status: "completed",
    });
  });

  it("replaces with a typed count, and sets status and score", () => {
    expect(applyEdit(row, { num_chapters_read: "3", list_status: "on_hold", score: "8" }, null)).toEqual(
      { ...row, num_chapters_read: 3, list_status: "on_hold", score: 8 },
    );
  });
});

describe("the outbox", () => {
  it("saves offline edits to the device instead of the server", async () => {
    const formData = new FormData();
    formData.set("entry_id", "7");
    formData.set("increment", "1");

    const result = await saveProgressEdit(formData, true);

    expect(result?.ok).toBe(true);
    expect(saveProgressLocally).not.toHaveBeenCalled();
    expect(outboxItems()).toMatchObject([{ entryId: 7, fields: { increment: "1" } }]);
    expect(localStorage.getItem("progress-outbox")).toContain('"increment":"1"');
  });

  it("lays queued edits over the row they belong to, in order", () => {
    enqueue(7, { increment: "1" });
    enqueue(8, { increment: "1" });
    enqueue(7, { increment: "1" });

    expect(overlay(row, outboxItems(), null).num_chapters_read).toBe(12);
  });

  it("drops another reader's edits", () => {
    enqueue(7, { increment: "1" });
    claimOutbox("someone-else");

    expect(outboxItems()).toEqual([]);
  });

  it("sends queued edits in order and clears them", async () => {
    enqueue(7, { increment: "1" });
    enqueue(7, { list_status: "completed" });

    expect(await flushOutbox()).toBe(2);
    expect(saveProgressLocally.mock.calls.map(([, fd]) => fd.get("increment"))).toEqual([
      "1",
      null,
    ]);
    expect(outboxItems()).toEqual([]);
  });

  it("keeps what could not reach the server", async () => {
    saveProgressLocally.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    enqueue(7, { increment: "1" });
    enqueue(7, { increment: "1" });

    expect(await flushOutbox()).toBe(0);
    expect(outboxItems()).toHaveLength(2);
  });
});

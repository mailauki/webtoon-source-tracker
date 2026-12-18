import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

// The section imports the action module, which reaches server-only code.
const { stopSyncing } = vi.hoisted(() => ({
  stopSyncing: vi.fn<(prev: unknown, formData: FormData) => Promise<unknown>>(
    async () => ({ ok: true, message: "Stopped." }),
  ),
}));
vi.mock("@/app/actions/remove-entry", () => ({
  removeEntry: vi.fn(),
  restoreEntry: vi.fn(),
  stopSyncing,
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

import { EntryRemove } from "@/app/entry/[id]/components/entry-remove";

const props = {
  entryId: 7,
  title: "A title",
  onMal: true,
  onAniList: true,
  syncToMal: true,
  syncToAniList: true,
  archived: false,
};

afterEach(() => {
  cleanup();
  stopSyncing.mockClear();
});

describe("stop syncing on the entry page", () => {
  it("stops one site, by name, for this entry", async () => {
    const user = userEvent.setup();
    render(<EntryRemove {...props} />);

    await user.click(screen.getByRole("button", { name: "Stop syncing with AniList" }));

    await vi.waitFor(() => expect(stopSyncing).toHaveBeenCalledOnce());
    const formData = stopSyncing.mock.calls[0][1] as FormData;
    expect(formData.get("entry_id")).toBe("7");
    expect(formData.get("site")).toBe("anilist");
  });

  it("offers no stop for a site the title isn't on or already isn't syncing to", () => {
    render(<EntryRemove {...props} onMal={false} syncToAniList={false} />);

    expect(screen.queryByRole("button", { name: /Stop syncing/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Remove from library" })).toBeInTheDocument();
  });
});

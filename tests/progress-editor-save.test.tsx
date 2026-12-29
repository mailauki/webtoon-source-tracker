import { act, cleanup, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

type State = { ok: true; message: string } | { ok: false; error: string } | null;

const { saveProgressLocally, syncProgress } = vi.hoisted(() => ({
  saveProgressLocally: vi.fn<(prev: unknown, data: FormData) => Promise<State>>(
    async () => ({ ok: true, message: "Saved." }),
  ),
  syncProgress: vi.fn<(prev: unknown, data: FormData) => Promise<State>>(
    async () => ({ ok: true, message: "Saved to MyAnimeList." }),
  ),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/app/actions/progress", () => ({ saveProgressLocally, syncProgress }));

import { ProgressEditor } from "@/app/entry/[id]/components/progress-editor";
import type { EntryDetail } from "@/lib/data/entries";
import { renderOnEntryPage } from "./helpers/edit-mode";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function entry(
  over: Partial<{ chapters: number; status: string; score: number; pending: string | null }> = {},
): EntryDetail {
  return {
    id: 1,
    list_status: over.status ?? "reading",
    num_chapters_read: over.chapters ?? 3,
    num_volumes_read: 0,
    score: over.score ?? 0,
    is_rereading: false,
    pending_sync_at: over.pending ?? null,
    sync_to_mal: true,
    sync_to_anilist: false,
    media_titles: { id: 10, mal_media_id: 1, anilist_media_id: null, num_chapters: 100 },
  } as unknown as EntryDetail;
}

/** Most tests here drive the editing controls, so the page starts in edit mode. */
const render = (ui: ReactElement) => renderOnEntryPage(ui, { editing: true });

/** A save that stays in flight until the test lets it go. */
function deferredSave() {
  let finish!: (state: State) => void;
  saveProgressLocally.mockImplementationOnce(
    () => new Promise<State>((resolve) => (finish = resolve)),
  );
  return (state: State) => act(async () => finish(state));
}

const exact = () => screen.getByLabelText("Chapters read") as HTMLInputElement;

describe("saving progress to the library", () => {
  it("shows values as text until Edit, with the stepper still at hand", async () => {
    const user = userEvent.setup();
    renderOnEntryPage(<ProgressEditor entry={entry({ score: 8 })} />);

    expect(screen.getByText("Reading")).toBeInTheDocument();
    expect(screen.getByText("★ 8")).toBeInTheDocument();
    expect(screen.queryByRole("combobox")).toBeNull();
    expect(screen.getByRole("button", { name: "One chapter forward" })).toBeEnabled();

    await user.click(screen.getByRole("button", { name: "Edit" }));
    expect(screen.getByLabelText("Status")).toBeInTheDocument();
  });

  it("saves a status as soon as it is picked, to the library only", async () => {
    const user = userEvent.setup();
    render(<ProgressEditor entry={entry()} />);

    await user.selectOptions(screen.getByLabelText("Status"), "on_hold");

    await vi.waitFor(() => expect(saveProgressLocally).toHaveBeenCalledOnce());
    const formData = saveProgressLocally.mock.calls[0][1];
    expect(formData.get("entry_id")).toBe("1");
    expect(formData.get("list_status")).toBe("on_hold");
    expect(syncProgress).not.toHaveBeenCalled();
  });

  it("saves a typed chapter count on Enter", async () => {
    const user = userEvent.setup();
    render(<ProgressEditor entry={entry()} />);

    await user.clear(exact());
    await user.type(exact(), "42{Enter}");

    await vi.waitFor(() => expect(saveProgressLocally).toHaveBeenCalledOnce());
    expect(saveProgressLocally.mock.calls[0][1].get("num_chapters_read")).toBe("42");
  });

  it("moves the count at once and holds it while the save is in flight", async () => {
    const finish = deferredSave();
    render(<ProgressEditor entry={entry()} />);

    await userEvent.click(screen.getByRole("button", { name: "One chapter forward" }));
    expect(exact().value).toBe("4");

    // A failed save hands the stored count back.
    await finish({ ok: false, error: "That change couldn't be saved." });
    expect(exact().value).toBe("3");
    expect(screen.getByRole("alert")).toHaveTextContent("That change couldn't be saved.");
  });

  it("follows the saved row once the save's re-render lands", () => {
    const { rerender } = render(<ProgressEditor entry={entry()} />);
    expect(exact().value).toBe("3");

    rerender(<ProgressEditor entry={entry({ chapters: 100, status: "completed", score: 8 })} />);

    expect(exact().value).toBe("100");
    expect((screen.getByLabelText("Status") as HTMLSelectElement).value).toBe("completed");
    expect((screen.getByLabelText("Score") as HTMLSelectElement).value).toBe("8");
  });

  it("counts up to the live total once it streams in, without remounting", async () => {
    let resolve!: (total: number | null) => void;
    const live = new Promise<number | null>((r) => (resolve = r));
    render(<ProgressEditor entry={entry()} liveTotal={live} />);

    await userEvent.clear(exact());
    await userEvent.type(exact(), "42");
    expect(screen.getByText("/ 100")).toBeInTheDocument();

    await act(async () => resolve(120));

    expect(screen.getByText("/ 120")).toBeInTheDocument();
    // What was typed survives the live answer arriving.
    expect(exact().value).toBe("42");
  });
});

describe("syncing to the sites", () => {
  it("offers Sync only while an edit is waiting, and sends this entry", async () => {
    const user = userEvent.setup();
    const { rerender } = renderOnEntryPage(<ProgressEditor entry={entry()} />);

    expect(screen.queryByRole("button", { name: /^Sync/ })).toBeNull();
    expect(screen.getByText(/In sync with MyAnimeList/)).toBeInTheDocument();

    rerender(<ProgressEditor entry={entry({ pending: "2026-12-18T12:00:00+00:00" })} />);
    expect(screen.getByText("Not synced to MyAnimeList yet.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Sync to MyAnimeList" }));

    await vi.waitFor(() => expect(syncProgress).toHaveBeenCalledOnce());
    expect(syncProgress.mock.calls[0][1].get("entry_id")).toBe("1");
  });

  it("links to the expired site's reconnect when Sync fails on it", async () => {
    syncProgress.mockResolvedValueOnce({
      ok: false,
      error: "Your AniList connection expired. Please reconnect.",
      needsReauth: true,
      reconnect: "/api/anilist/connect",
    } as State);
    const user = userEvent.setup();
    renderOnEntryPage(
      <ProgressEditor entry={entry({ pending: "2026-12-18T12:00:00+00:00" })} />,
    );

    await user.click(screen.getByRole("button", { name: "Sync to MyAnimeList" }));

    expect(await screen.findByRole("link", { name: "Reconnect" })).toHaveAttribute(
      "href",
      "/api/anilist/connect",
    );
  });
});

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/app/actions/progress", () => ({
  saveProgressLocally: vi.fn(),
  syncProgress: vi.fn(),
}));

import { ProgressEditor } from "@/app/entry/[id]/components/progress-editor";
import type { EntryDetail } from "@/lib/data/entries";

/**
 * What the progress editor promises about where Sync sends an edit.
 *
 * The label used to be derived from `mal_media_id` alone, which ignored both
 * sync flags — so a title excluded from MyAnimeList still offered "Save to
 * MyAnimeList" while the action wrote it to AniList only. One row in this
 * database was in exactly that state. A button that names the wrong service is
 * worse than a vague one: it is the only thing telling the user what an edit
 * will do to lists the app does not own.
 */

afterEach(cleanup);

function entry(over: {
  mal?: number | null;
  anilist?: number | null;
  syncMal?: boolean;
  syncAniList?: boolean;
}): EntryDetail {
  return {
    id: 1,
    // An edit saved locally and not yet synced: the state that offers Sync.
    pending_sync_at: "2026-12-18T12:00:00+00:00",
    list_status: "reading",
    num_chapters_read: 3,
    num_volumes_read: 0,
    score: 0,
    is_rereading: false,
    sync_to_mal: over.syncMal ?? true,
    sync_to_anilist: over.syncAniList ?? true,
    media_titles: {
      id: 10,
      mal_media_id: over.mal === undefined ? 121496 : over.mal,
      anilist_media_id: over.anilist === undefined ? 105398 : over.anilist,
      num_chapters: 100,
    },
  } as unknown as EntryDetail;
}

const sync = () => screen.getByRole("button", { name: /^Sync/ });

describe("ProgressEditor names the services Sync reaches", () => {
  it("names both when both are live", () => {
    render(<ProgressEditor entry={entry({})} />);
    expect(sync()).toHaveTextContent("Sync to MyAnimeList and AniList");
  });

  // The live mismatch: on both sites, but excluded from MyAnimeList.
  it("drops a site the title is excluded from", () => {
    render(<ProgressEditor entry={entry({ syncMal: false })} />);
    expect(sync()).toHaveTextContent("Sync to AniList");
    expect(sync()).not.toHaveTextContent("MyAnimeList");
  });

  it("drops a site that does not have the title", () => {
    render(<ProgressEditor entry={entry({ anilist: null })} />);
    expect(sync()).toHaveTextContent("Sync to MyAnimeList");
  });

  it("drops a site that isn't connected", () => {
    render(<ProgressEditor entry={entry({})} linked={{ mal: true, anilist: false }} />);
    expect(sync()).toHaveTextContent("Sync to MyAnimeList");
    expect(sync()).not.toHaveTextContent("AniList");
  });

  it("offers no Sync when both sides are paused", () => {
    // Still saveable — the edit stays in the library — but there is nowhere
    // to sync it, so no Sync and no claim of a service.
    render(
      <ProgressEditor entry={entry({ syncMal: false, syncAniList: false })} />,
    );
    expect(screen.queryByRole("button", { name: /^Sync/ })).toBeNull();
    expect(screen.getByRole("button", { name: /one chapter forward/i })).toBeEnabled();
    expect(screen.getByText("Changes save to your library.")).toBeInTheDocument();
  });

  it("disables the controls when the edit has nowhere to go", () => {
    // AniList-only and AniList switched off: the action refuses this, so the
    // controls say so rather than letting a chapter be counted first.
    render(
      <ProgressEditor entry={entry({ mal: null, syncAniList: false })} />,
    );
    expect(screen.getByRole("button", { name: /one chapter forward/i })).toBeDisabled();
    expect(screen.getByText(/nowhere to record progress/i)).toBeInTheDocument();
  });
});

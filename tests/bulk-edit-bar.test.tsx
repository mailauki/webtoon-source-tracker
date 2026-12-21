import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";

const { bulkEdit, toast } = vi.hoisted(() => ({
  bulkEdit: vi.fn(),
  toast: { error: vi.fn(), success: vi.fn() },
}));
vi.mock("@/app/actions/bulk-edit", () => ({ bulkEdit }));
vi.mock("@/app/actions/library-prefs", () => ({ saveLibraryPrefs: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

// The real card is not under test; this one exposes the selection it is given.
vi.mock("@/components/entry-card", () => ({
  EntryCard: ({
    entry,
    selection,
  }: {
    entry: { id: number };
    selection?: { checked: boolean; onToggle: () => void };
  }) =>
    selection ? (
      <button aria-pressed={selection.checked} onClick={selection.onToggle}>
        {`pick ${entry.id}`}
      </button>
    ) : null,
}));

import {
  LibraryFilters,
  LibraryEntries,
  SelectToggle,
} from "@/app/library/components/library-entries";
import { DEFAULT_SORT } from "@/lib/data/library-prefs";
import type { LibraryRow } from "@/lib/data/entries";
import type { Source } from "@/lib/data/rank-sources";

const ROWS = [1, 2, 3].map(
  (id) =>
    ({
      id,
      list_status: "reading",
      score: 0,
      media_titles: { id: id * 100, title: `T${id}`, title_en: null },
      entry_sources: [
        {
          is_primary: false,
          is_official: true,
          is_paid: false,
          is_hiatus: false,
          is_owned: false,
          sources: { id: 7 },
        },
      ],
    }) as unknown as LibraryRow,
);

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function renderShelf() {
  render(
    <LibraryFilters initial={{ sort: DEFAULT_SORT, status: "", source: "" }}>
      <SelectToggle />
      <LibraryEntries
        entries={ROWS}
        catalog={[{ id: 7, name: "Webtoon" } as Source]}
        emptyFiltered={null}
        emptyUnfiltered={null}
        isPro
      />
    </LibraryFilters>,
  );
}

it("asks where to remove from, defaulting to the library only", async () => {
  bulkEdit.mockResolvedValue({ applied: [1, 2, 3], failed: [], skipped: [] });
  renderShelf();

  await userEvent.click(screen.getByRole("button", { name: "Select" }));
  await userEvent.click(screen.getByRole("button", { name: "All" }));
  await userEvent.click(screen.getByRole("button", { name: "Edit" }));
  await userEvent.click(await screen.findByRole("button", { name: "Remove…" }));

  expect(
    (screen.getByRole("checkbox", { name: /From my library/ }) as HTMLInputElement)
      .checked,
  ).toBe(true);
  await userEvent.click(screen.getByRole("checkbox", { name: /From AniList/ }));
  await userEvent.click(screen.getByRole("button", { name: "Remove 3 titles" }));

  expect(bulkEdit).toHaveBeenCalledWith([1, 2, 3], {
    kind: "remove",
    fromLibrary: true,
    fromMal: false,
    fromAniList: true,
  });
});

it("applies one status to the picks and keeps the failures picked", async () => {
  bulkEdit.mockResolvedValue({
    applied: [1],
    failed: [{ entryId: 2, error: "MyAnimeList is rate limiting us." }],
    skipped: [3],
  });

  render(
    <LibraryFilters initial={{ sort: DEFAULT_SORT, status: "", source: "" }}>
      <SelectToggle />
      <LibraryEntries
        entries={ROWS}
        emptyFiltered={null}
        emptyUnfiltered={null}
        isPro
      />
    </LibraryFilters>,
  );

  await userEvent.click(screen.getByRole("button", { name: "Select" }));
  await userEvent.click(screen.getByRole("button", { name: "All" }));
  await userEvent.click(screen.getByRole("button", { name: "Edit" }));
  await userEvent.selectOptions(
    await screen.findByRole("combobox", { name: "Status" }),
    "on_hold",
  );

  expect(bulkEdit).toHaveBeenCalledWith([1, 2, 3], {
    kind: "status",
    status: "on_hold",
  });
  expect(toast.error).toHaveBeenCalledWith("1 of 3 marked On hold.", {
    description: "MyAnimeList is rate limiting us.",
  });
  expect(screen.getByText("2 selected")).toBeTruthy();
  expect(
    screen.getByRole("button", { name: "pick 1" }).getAttribute("aria-pressed"),
  ).toBe("false");
});

it("sets only the source flags that were changed", async () => {
  bulkEdit.mockResolvedValue({ applied: [1, 2, 3], failed: [], skipped: [] });
  renderShelf();

  await userEvent.click(screen.getByRole("button", { name: "Select" }));
  await userEvent.click(screen.getByRole("button", { name: "All" }));
  await userEvent.click(screen.getByRole("button", { name: "Edit" }));
  await userEvent.selectOptions(
    await screen.findByRole("combobox", { name: "Edit source" }),
    "7",
  );
  const apply = screen.getByRole("button", { name: "Apply" });
  expect((apply as HTMLButtonElement).disabled).toBe(true);
  await userEvent.selectOptions(screen.getByRole("combobox", { name: "Paid" }), "true");
  await userEvent.selectOptions(
    screen.getByRole("combobox", { name: "Official" }),
    "false",
  );
  await userEvent.click(apply);

  expect(bulkEdit).toHaveBeenCalledWith([1, 2, 3], {
    kind: "sourceFlags",
    sourceId: 7,
    flags: { isPaid: true, isOfficial: false },
  });
});

it("only offers edits that would change a pick", async () => {
  renderShelf();

  await userEvent.click(screen.getByRole("button", { name: "Select" }));
  await userEvent.click(screen.getByRole("button", { name: "All" }));
  await userEvent.click(screen.getByRole("button", { name: "Edit" }));

  // Every pick is already Reading and already has Webtoon.
  const status = await screen.findByRole("combobox", { name: "Status" });
  expect(Array.from((status as HTMLSelectElement).options, (o) => o.value)).not.toContain(
    "reading",
  );
  expect(screen.queryByRole("combobox", { name: "Add source" })).toBeNull();

  await userEvent.selectOptions(screen.getByRole("combobox", { name: "Edit source" }), "7");
  const official = screen.getByRole("combobox", { name: "Official" }) as HTMLSelectElement;
  expect(Array.from(official.options, (o) => o.text)).toEqual(["Leave as is", "No"]);
});

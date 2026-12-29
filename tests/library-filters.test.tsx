import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// vi.mock is hoisted above every const, so the spy has to be hoisted with it.
const { saveLibraryPrefs } = vi.hoisted(() => ({
  saveLibraryPrefs: vi.fn(async () => {}),
}));
vi.mock("@/app/actions/library-prefs", () => ({ saveLibraryPrefs }));

// next/navigation is mocked because the tree pulls it in; nothing under test
// calls it. The chips do not navigate — the selection is stored per user, so
// there is no URL for them to write.
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }),
}));

// EntryCard pulls in next/image and Link, neither of which is under test here.
vi.mock("@/components/entry-card", () => ({
  EntryCard: ({ entry }: { entry: { id: number } }) => (
    <div data-testid="entry">{entry.id}</div>
  ),
}));

import {
  LibraryFilterMenu,
  LibraryFilterSidebar,
  StatusTabs,
} from "@/app/library/components/library-filter-menu";
import { LibraryFilters, LibraryEntries } from "@/app/library/components/library-entries";
import { DEFAULT_SORT } from "@/lib/data/library-prefs";
import type { LibraryRow } from "@/lib/data/entries";

/** Only the fields the filters actually read. */
function row(
  id: number,
  list_status: string,
  slugs: (string | null)[] = [],
  title = `Title ${id}`,
  title_en: string | null = null,
  /** Per-source hiatus flags, positional. Defaults to none paused. */
  hiatus: boolean[] = [],
  /** Per-source owned flags, positional. Defaults to none owned. */
  owned: boolean[] = [],
): LibraryRow {
  return {
    id,
    list_status,
    media_titles: { title, title_en },
    entry_sources: slugs.map((slug, i) => ({
      is_hiatus: hiatus[i] ?? false,
      is_owned: owned[i] ?? false,
      sources: slug ? { slug } : null,
    })),
  } as unknown as LibraryRow;
}

const ROWS = [
  row(1, "reading", ["webtoon"]),
  row(2, "reading", []),
  row(3, "completed", ["tapas"]),
  row(4, "dropped", ["webtoon", "tapas"]),
];

const STATUSES = [
  { value: "reading", label: "Reading" },
  { value: "completed", label: "Completed" },
  { value: "dropped", label: "Dropped" },
];
const SOURCES = [
  { value: "webtoon", label: "Webtoon" },
  { value: "tapas", label: "Tapas" },
];

function setup(initial = { status: "", source: "" }) {
  return render(
    <LibraryFilters initial={{ sort: DEFAULT_SORT, ...initial }}>
      <StatusTabs statuses={STATUSES} total={ROWS.length} />
      <LibraryFilterMenu sources={SOURCES} statuses={STATUSES} total={ROWS.length} />
      <LibraryEntries
        entries={ROWS}
        emptyFiltered={<p>No titles match</p>}
        emptyUnfiltered={<p>Nothing synced yet</p>}
        isPro
      />
    </LibraryFilters>,
  );
}

const visibleIds = () =>
  screen.queryAllByTestId("entry").map((n) => Number(n.textContent));

/**
 * Opens the filter menu. Every control now lives behind this one trigger.
 *
 * The toggles deliberately leave the menu open, so a helper called after one
 * of them would otherwise find the trigger covered. Closing first makes every
 * helper safe to call from any state.
 */
async function openMenu() {
  // The sheet stays open after a toggle, and covers the trigger while it is.
  if (screen.queryByRole("dialog")) return;
  await userEvent.click(screen.getByRole("button", { name: /^Filters/ }));
}

/**
 * Pick a status or source, the way a user would: open the sheet, click that
 * group's chip, and close it again.
 *
 * Several groups have an "All" chip, so the lookup is scoped to the one
 * group rather than searched for document-wide.
 */
async function choose(group: "Status" | "Source" | "Series", label: string) {
  await openMenu();
  const chips = within(screen.getByRole("radiogroup", { name: group })).getAllByRole("radio");
  const match = chips.find((el) =>
    new RegExp(`^${label}`).test(el.textContent ?? ""),
  );
  if (!match) throw new Error(`No ${group} option matching ${label}`);
  await userEvent.click(match);
  await userEvent.keyboard("{Escape}");
}

/** The switch for one of the boolean filters. */
async function toggleItem(name: RegExp) {
  await openMenu();
  const item = await screen.findByRole("button", { name });
  await userEvent.click(item);
  return item;
}

/** Reads a switch's state without leaving the sheet open for the next act. */
async function toggleState(name: RegExp) {
  await openMenu();
  const item = await screen.findByRole("button", { name });
  const checked = item.getAttribute("aria-pressed");
  await userEvent.keyboard("{Escape}");
  return checked;
}

// Vitest does not enable RTL's auto-cleanup, so renders would otherwise
// accumulate in one document and every query would find duplicates.
afterEach(cleanup);
beforeEach(() => {
  saveLibraryPrefs.mockClear();
});

describe("filtering", () => {
  it("shows everything when no filter is set", () => {
    setup();
    expect(visibleIds()).toEqual([1, 2, 3, 4]);
  });

  it("narrows the grid to the chosen status", async () => {
    setup();
    await choose("Status", "Reading");
    expect(visibleIds()).toEqual([1, 2]);
  });

  it("matches a title on its primary source only", async () => {
    setup();
    await choose("Source", "Tapas");
    // Row 4 is also on Tapas, but is read on Webtoon, its first source.
    expect(visibleIds()).toEqual([3]);
  });

  it("treats 'No source' as titles with no sources at all", async () => {
    setup();
    await choose("Source", "No source");
    expect(visibleIds()).toEqual([2]);
  });

  it("combines status and source", async () => {
    setup();
    await choose("Status", "Reading");
    await choose("Source", "Webtoon");
    expect(visibleIds()).toEqual([1]);
  });

  it("starts from the stored preference", () => {
    setup({ status: "completed", source: "" });
    expect(visibleIds()).toEqual([3]);
  });
});

describe("empty states", () => {
  it("distinguishes 'nothing synced' from 'nothing matches'", async () => {
    setup();
    expect(screen.queryByText("Nothing synced yet")).not.toBeInTheDocument();

    await choose("Status", "Completed");
    await choose("Source", "Webtoon");

    expect(screen.getByText("No titles match")).toBeInTheDocument();
    expect(screen.queryByText("Nothing synced yet")).not.toBeInTheDocument();
  });

  // An unfiltered shelf with nothing on it has not been synced — the chips
  // cannot be what is hiding a title, because there is none.
  it("uses the unfiltered empty state for an empty shelf", () => {
    render(
      <LibraryFilters
        initial={{ status: "", source: "", sort: DEFAULT_SORT }}
      >
        <StatusTabs statuses={STATUSES} total={ROWS.length} />
      <LibraryFilterMenu sources={SOURCES} statuses={STATUSES} total={ROWS.length} />
        <LibraryEntries
          entries={[]}
          emptyFiltered={<p>No titles match</p>}
          emptyUnfiltered={<p>Nothing synced yet</p>}
          isPro
        />
      </LibraryFilters>,
    );

    expect(screen.getByText("Nothing synced yet")).toBeInTheDocument();
    expect(screen.queryByText("No titles match")).not.toBeInTheDocument();
  });
});

describe("persistence", () => {
  it("saves the selection", async () => {
    setup();
    await choose("Status", "Reading");
    expect(saveLibraryPrefs).toHaveBeenCalledWith({ status: "reading" });
  });

  // Regression: "" must be stored as the explicit `all` sentinel — null would
  // read as "never chose", and the old filter would come back on the next
  // visit. The chips used to clear by re-clicking the active one; in a radio
  // group that is a no-op (see below), so "All" is the route now.
  it("stores a cleared filter as the explicit sentinel", async () => {
    setup({ status: "reading", source: "" });
    await choose("Status", "All");
    expect(saveLibraryPrefs).toHaveBeenCalledWith({ status: "all" });
    expect(visibleIds()).toEqual([1, 2, 3, 4]);
  });

  // The chips toggled: clicking the active one cleared the filter. A menu
  // item must not — an item showing itself as chosen that unsets on click is
  // a trap, and "All" is right there.
  it("leaves the filter alone when the active item is re-selected", async () => {
    setup({ status: "reading", source: "" });
    await choose("Status", "Reading");
    expect(saveLibraryPrefs).not.toHaveBeenCalled();
    expect(visibleIds()).toEqual([1, 2]);
  });

  // Clearing is independent writes rather than one action, so each filter
  // that was set has to come back off — and the ones already off must not be
  // written at all.
  it("clears every active filter at once, the status included", async () => {
    setup({ status: "reading", source: "webtoon" });
    await openMenu();
    await userEvent.click(screen.getByRole("button", { name: "Reset" }));

    expect(saveLibraryPrefs).toHaveBeenCalledWith({ source: "all" });
    expect(saveLibraryPrefs).toHaveBeenCalledWith({ status: "all" });
    expect(visibleIds()).toEqual([1, 2, 3, 4]);
  });

  it("names the chosen status beside the filter icon, but not All", async () => {
    setup({ status: "reading", source: "" });
    expect(screen.getByRole("button", { name: /^Filters/ })).toHaveTextContent("Reading");
    expect(screen.getByRole("button", { name: /^Filters/ })).toHaveAccessibleName("Filters: Reading");

    await choose("Status", "All");
    expect(screen.getByRole("button", { name: /^Filters/ })).toHaveTextContent("");
    expect(screen.getByRole("button", { name: /^Filters/ })).toHaveAccessibleName("Filters");
  });

  // The wide-screen surface for the same filter.
  it("picks a status from the tabs too", async () => {
    setup();
    await userEvent.click(screen.getByRole("tab", { name: /^Reading/ }));
    expect(saveLibraryPrefs).toHaveBeenCalledWith({ status: "reading" });
    expect(screen.getByRole("button", { name: /^Filters/ })).toHaveTextContent("Reading");
  });

  // Nothing to clear means no dead row in the menu.
  it("offers no clear action on an unfiltered shelf", async () => {
    setup();
    await openMenu();
    expect(
      screen.queryByRole("button", { name: "Reset" }),
    ).not.toBeInTheDocument();
  });

  it("saves only the filter that changed", async () => {
    setup({ status: "reading", source: "webtoon" });
    await choose("Source", "Tapas");
    // A source click must not overwrite the saved status.
    expect(saveLibraryPrefs).toHaveBeenCalledWith({ source: "tapas" });
  });
});

describe("hide hiatus toggle", () => {
  // 5 is paused on its only source; 6 is paused on its primary (Webtoon) but
  // not on Tapas, and the primary is what counts. Appended to the shared shelf so the existing rows keep their ids.
  const SHELF = [
    ...ROWS,
    row(5, "reading", ["webtoon"], "Title 5", null, [true]),
    row(6, "reading", ["webtoon", "tapas"], "Title 6", null, [true, false]),
  ];

  function setupShelf(initial = { status: "", source: "" }) {
    return render(
      <LibraryFilters initial={{ sort: DEFAULT_SORT, ...initial }}>
        <StatusTabs statuses={STATUSES} total={ROWS.length} />
      <LibraryFilterMenu sources={SOURCES} statuses={STATUSES} total={ROWS.length} />
        <LibraryEntries
          entries={SHELF}
          emptyFiltered={<p>No titles match</p>}
          emptyUnfiltered={<p>Nothing synced yet</p>}
          isPro
        />
      </LibraryFilters>,
    );
  }

  const HIATUS = /Hide hiatus/;

  it("shows hiatus titles by default", async () => {
    setupShelf();
    expect(visibleIds()).toEqual([1, 2, 3, 4, 5, 6]);
    expect(await toggleState(HIATUS)).toBe("false");
  });

  it("hides titles paused on their primary source when pressed", async () => {
    setupShelf();
    await toggleItem(HIATUS);

    expect(visibleIds()).toEqual([1, 2, 3, 4]);
    expect(await toggleState(HIATUS)).toBe("true");
  });

  it("brings them back when pressed again", async () => {
    setupShelf();
    const item = await toggleItem(HIATUS);
    await userEvent.click(item);
    expect(visibleIds()).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it("persists the choice as a boolean, not a sentinel", async () => {
    setupShelf();
    await toggleItem(HIATUS);
    expect(saveLibraryPrefs).toHaveBeenCalledWith({ hideHiatus: true });

    await toggleItem(HIATUS);
    // false must survive as false — it is "show them again", not an empty
    // value to be normalised to the `all` sentinel.
    expect(saveLibraryPrefs).toHaveBeenLastCalledWith({ hideHiatus: false });
  });

  it("starts pressed when the stored preference says so", async () => {
    render(
      <LibraryFilters
        initial={{ status: "", source: "", hideHiatus: true, sort: DEFAULT_SORT }}
      >
        <StatusTabs statuses={STATUSES} total={ROWS.length} />
      <LibraryFilterMenu sources={SOURCES} statuses={STATUSES} total={ROWS.length} />
        <LibraryEntries
          entries={SHELF}
          emptyFiltered={<p>No titles match</p>}
          emptyUnfiltered={<p>Nothing synced yet</p>}
          isPro
        />
      </LibraryFilters>,
    );

    expect(await toggleState(HIATUS)).toBe("true");
    expect(visibleIds()).toEqual([1, 2, 3, 4]);
  });

  it("narrows alongside a source chip rather than replacing it", async () => {
    setupShelf({ status: "", source: "webtoon" });
    await toggleItem(HIATUS);
    // Read on Webtoon: 1, 4, 5 and 6 — of which 5 and 6 are paused there.
    expect(visibleIds()).toEqual([1, 4]);
  });

  it("shows the filtered empty state when it hides the last title", async () => {
    render(
      <LibraryFilters initial={{ status: "", source: "", sort: DEFAULT_SORT }}>
        <StatusTabs statuses={STATUSES} total={ROWS.length} />
      <LibraryFilterMenu sources={SOURCES} statuses={STATUSES} total={ROWS.length} />
        <LibraryEntries
          entries={[row(9, "reading", ["webtoon"], "Title 9", null, [true])]}
          emptyFiltered={<p>No titles match</p>}
          emptyUnfiltered={<p>Nothing synced yet</p>}
          isPro
        />
      </LibraryFilters>,
    );

    await toggleItem(HIATUS);
    // "your filters hid it", not "nothing synced yet" — the shelf is not empty.
    expect(screen.getByText("No titles match")).toBeInTheDocument();
  });
});

describe("owned only toggle", () => {
  // 7 is owned on its only source; 8 is owned only on Tapas, not on its
  // primary (Webtoon); 9 is owned nowhere. Appended to the shared shelf so the existing rows keep their ids
  // — and note none of ROWS is owned, which is what the default-off tests
  // lean on.
  const SHELF = [
    ...ROWS,
    row(7, "reading", ["webtoon"], "Title 7", null, [], [true]),
    row(8, "reading", ["webtoon", "tapas"], "Title 8", null, [], [false, true]),
    row(9, "reading", ["webtoon"], "Title 9", null, [], [false]),
  ];

  function setupShelf(initial = { status: "", source: "" }) {
    return render(
      <LibraryFilters initial={{ sort: DEFAULT_SORT, ...initial }}>
        <StatusTabs statuses={STATUSES} total={ROWS.length} />
      <LibraryFilterMenu sources={SOURCES} statuses={STATUSES} total={ROWS.length} />
        <LibraryEntries
          entries={SHELF}
          emptyFiltered={<p>No titles match</p>}
          emptyUnfiltered={<p>Nothing synced yet</p>}
          isPro
        />
      </LibraryFilters>,
    );
  }

  const OWNED = /Owned only/;

  it("shows the whole shelf by default", async () => {
    setupShelf();
    expect(visibleIds()).toEqual([1, 2, 3, 4, 7, 8, 9]);
    expect(await toggleState(OWNED)).toBe("false");
  });

  it("keeps only owned titles when pressed", async () => {
    setupShelf();
    await toggleItem(OWNED);

    // 8 goes: owning it on Tapas is not owning it where it is read.
    expect(visibleIds()).toEqual([7]);
    expect(await toggleState(OWNED)).toBe("true");
  });

  it("brings the rest back when pressed again", async () => {
    setupShelf();
    const item = await toggleItem(OWNED);
    await userEvent.click(item);
    expect(visibleIds()).toEqual([1, 2, 3, 4, 7, 8, 9]);
  });

  it("persists the choice as a boolean, not a sentinel", async () => {
    setupShelf();
    await toggleItem(OWNED);
    expect(saveLibraryPrefs).toHaveBeenCalledWith({ ownedOnly: true });

    await toggleItem(OWNED);
    // false must survive as false — it is "show the whole shelf again", not an
    // empty value to be normalised to the `all` sentinel.
    expect(saveLibraryPrefs).toHaveBeenLastCalledWith({ ownedOnly: false });
  });

  it("starts pressed when the stored preference says so", async () => {
    render(
      <LibraryFilters
        initial={{ status: "", source: "", ownedOnly: true, sort: DEFAULT_SORT }}
      >
        <StatusTabs statuses={STATUSES} total={ROWS.length} />
      <LibraryFilterMenu sources={SOURCES} statuses={STATUSES} total={ROWS.length} />
        <LibraryEntries
          entries={SHELF}
          emptyFiltered={<p>No titles match</p>}
          emptyUnfiltered={<p>Nothing synced yet</p>}
          isPro
        />
      </LibraryFilters>,
    );

    expect(await toggleState(OWNED)).toBe("true");
    expect(visibleIds()).toEqual([7]);
  });

  it("narrows alongside a source chip rather than replacing it", async () => {
    setupShelf({ status: "", source: "webtoon" });
    await toggleItem(OWNED);
    // Read on Webtoon: 1, 4, 7, 8 and 9 — of which only 7 is owned there.
    expect(visibleIds()).toEqual([7]);
  });

  it("shows the filtered empty state when nothing is owned", async () => {
    render(
      <LibraryFilters initial={{ status: "", source: "", sort: DEFAULT_SORT }}>
        <StatusTabs statuses={STATUSES} total={ROWS.length} />
      <LibraryFilterMenu sources={SOURCES} statuses={STATUSES} total={ROWS.length} />
        <LibraryEntries
          entries={[row(1, "reading", ["webtoon"])]}
          emptyFiltered={<p>No titles match</p>}
          emptyUnfiltered={<p>Nothing synced yet</p>}
          isPro
        />
      </LibraryFilters>,
    );

    await toggleItem(OWNED);
    // "your filters hid it", not "nothing synced yet" — the shelf has a title
    // on it, the user just owns none of it. This is the case that makes
    // off-by-default matter.
    expect(screen.getByText("No titles match")).toBeInTheDocument();
  });
});

describe("the hide-adult-titles toggle", () => {
  // The toggle is for a viewer who may see adult titles at all. An account
  // under the age floor never receives those rows (getLibrary removes them),
  // so an item here would filter an empty set.

  function setupNsfw(canSeeNsfw: boolean) {
    return render(
      <LibraryFilters
        canSeeNsfw={canSeeNsfw}
        initial={{ status: "", source: "", sort: DEFAULT_SORT }}
      >
        <StatusTabs statuses={STATUSES} total={ROWS.length} />
      <LibraryFilterMenu sources={SOURCES} statuses={STATUSES} total={ROWS.length} />
        <LibraryEntries
          entries={ROWS}
          emptyFiltered={<p>No titles match</p>}
          emptyUnfiltered={<p>Nothing synced yet</p>}
          isPro
        />
      </LibraryFilters>,
    );
  }

  it("is offered to a confirmed adult", async () => {
    setupNsfw(true);
    await userEvent.click(screen.getByRole("button", { name: /^Filters/ }));

    expect(
      screen.getByRole("button", { name: "Hide adult titles" }),
    ).toBeInTheDocument();
  });

  it("is absent for an account under the age floor", async () => {
    setupNsfw(false);
    await userEvent.click(screen.getByRole("button", { name: /^Filters/ }));

    // Absent, not disabled: it cannot change what is on screen, and it would
    // advertise a category the app is not offering this account.
    expect(
      screen.queryByRole("button", { name: "Hide adult titles" }),
    ).toBeNull();
  });

  it("leaves the neighbouring toggles alone either way", async () => {
    setupNsfw(false);
    await userEvent.click(screen.getByRole("button", { name: /^Filters/ }));

    expect(
      screen.getByRole("button", { name: "Hide hiatus" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Owned only" }),
    ).toBeInTheDocument();
  });
});

describe("series filter", () => {
  // 7 is finished, 8 still publishing, 9 paused upstream (still ongoing),
  // 10 discontinued (no more chapters: completed), 11 has no status at all.
  const withStatus = (id: number, mal_status: string | null) =>
    ({
      ...row(id, "reading"),
      media_titles: { title: `Title ${id}`, title_en: null, mal_status },
    }) as unknown as LibraryRow;
  const SHELF = [
    withStatus(7, "finished"),
    withStatus(8, "currently_publishing"),
    withStatus(9, "on_hiatus"),
    withStatus(10, "discontinued"),
    withStatus(11, null),
  ];

  function setupShelf(publication?: "" | "ongoing" | "completed") {
    return render(
      <LibraryFilters
        initial={{ sort: DEFAULT_SORT, status: "", source: "", publication }}
      >
        <StatusTabs statuses={STATUSES} total={ROWS.length} />
      <LibraryFilterMenu sources={SOURCES} statuses={STATUSES} total={ROWS.length} />
        <LibraryEntries
          entries={SHELF}
          emptyFiltered={<p>No titles match</p>}
          emptyUnfiltered={<p>Nothing synced yet</p>}
          isPro
        />
      </LibraryFilters>,
    );
  }

  it("shows every series by default", () => {
    setupShelf();
    expect(visibleIds()).toEqual([7, 8, 9, 10, 11]);
  });

  it("narrows to completed series: finished or discontinued", async () => {
    setupShelf();
    await choose("Series", "Completed");
    expect(visibleIds()).toEqual([7, 10]);
  });

  it("narrows to ongoing series, including one paused upstream", async () => {
    setupShelf();
    await choose("Series", "Ongoing");
    expect(visibleIds()).toEqual([8, 9]);
  });

  it("saves the choice, and All as the sentinel", async () => {
    setupShelf();
    await choose("Series", "Ongoing");
    expect(saveLibraryPrefs).toHaveBeenCalledWith({ publication: "ongoing" });

    await choose("Series", "All");
    expect(saveLibraryPrefs).toHaveBeenLastCalledWith({ publication: "all" });
    expect(visibleIds()).toEqual([7, 8, 9, 10, 11]);
  });

  it("starts from the stored preference and counts it on the trigger", () => {
    setupShelf("completed");
    expect(visibleIds()).toEqual([7, 10]);
    expect(
      screen.getByRole("button", { name: /^Filters, 1 active/ }),
    ).toBeInTheDocument();
  });

  it("is cleared along with the other filters", async () => {
    setupShelf("completed");
    await openMenu();
    await userEvent.click(screen.getByRole("button", { name: "Reset" }));
    expect(saveLibraryPrefs).toHaveBeenCalledWith({ publication: "all" });
    expect(visibleIds()).toEqual([7, 8, 9, 10, 11]);
  });
});

describe("filter sidebar", () => {
  // The environment's own localStorage is Node's, which lacks most of the
  // Web Storage API; and jsdom has no matchMedia, so "wide" is stubbed.
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key),
    });
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query === "(min-width: 1024px)" }));
  });
  afterEach(() => vi.unstubAllGlobals());

  function setupWide() {
    return render(
      <LibraryFilters initial={{ status: "", source: "", sort: DEFAULT_SORT }} entries={ROWS}>
        <LibraryFilterMenu sources={SOURCES} statuses={STATUSES} total={ROWS.length} />
        <LibraryFilterSidebar sources={SOURCES} />
        <LibraryEntries
          entries={ROWS}
          emptyFiltered={<p>No titles match</p>}
          emptyUnfiltered={<p>Nothing synced yet</p>}
          isPro
        />
      </LibraryFilters>,
    );
  }

  it("is closed by default, and the trigger toggles it instead of the sheet", async () => {
    setupWide();
    expect(screen.queryByRole("complementary", { name: "Filters" })).toBeNull();

    await userEvent.click(screen.getByRole("button", { name: /^Filters/ }));
    const sidebar = screen.getByRole("complementary", { name: "Filters" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(localStorage.getItem("library-filter-sidebar")).toBe("open");

    // The same filters as the sheet, and they move the shelf.
    const chips = within(within(sidebar).getByRole("radiogroup", { name: "Source" })).getAllByRole("radio");
    await userEvent.click(chips.find((c) => c.textContent === "Tapas")!);
    expect(saveLibraryPrefs).toHaveBeenCalledWith({ source: "tapas" });
    expect(within(sidebar).getByText(/series$/)).toHaveTextContent(`${visibleIds().length} series`);

    await userEvent.click(screen.getByRole("button", { name: /^Filters/ }));
    expect(screen.queryByRole("complementary", { name: "Filters" })).toBeNull();
    expect(localStorage.getItem("library-filter-sidebar")).toBeNull();
  });

  it("leaves the status to the tabs and closes from its own button", async () => {
    localStorage.setItem("library-filter-sidebar", "open");
    setupWide();
    const sidebar = screen.getByRole("complementary", { name: "Filters" });
    expect(within(sidebar).queryByRole("radiogroup", { name: "Status" })).toBeNull();

    await userEvent.click(within(sidebar).getByRole("button", { name: "Close filters" }));
    expect(screen.queryByRole("complementary", { name: "Filters" })).toBeNull();
  });
});

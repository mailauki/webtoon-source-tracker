import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { waitFor } from "@testing-library/react";

// vi.mock is hoisted above every const, so the spy has to be hoisted with it.
const { saveProgressLocally } = vi.hoisted(() => ({
  saveProgressLocally: vi.fn<
    (prev: unknown, formData: FormData) => Promise<ProgressState>
  >(async () => ({ ok: true, message: "Saved" })),
}));
vi.mock("@/app/actions/progress", () => ({ saveProgressLocally }));

// The dialog imports these actions, which reach through to server-only code.
const { addEntrySource } = vi.hoisted(() => ({
  addEntrySource: vi.fn<
    (
      prev: unknown,
      formData: FormData,
    ) => Promise<{ error?: string; message?: string } | null>
  >(async () => ({ message: "Source added." })),
}));
const { setEntrySourceUrl } = vi.hoisted(() => ({
  setEntrySourceUrl: vi.fn<
    (
      prev: unknown,
      formData: FormData,
    ) => Promise<{ error?: string; message?: string } | null>
  >(async () => ({ message: "Link saved." })),
}));
vi.mock("@/app/actions/entry-sources", () => ({
  addEntrySource,
  setEntrySourceUrl,
  updateEntrySource: vi.fn(async () => ({ message: "Source updated." })),
  removeEntrySource: vi.fn(async () => ({ message: "Source removed." })),
}));


const { toastError } = vi.hoisted(() => ({ toastError: vi.fn() }));
vi.mock("sonner", () => ({
  toast: { error: toastError, success: vi.fn() },
}));

import type { ProgressState } from "@/app/actions/progress";
import { EntryCard } from "@/components/entry-card";
import {
  nextStatus,
  quickAddSource,
} from "@/components/entry-card-menu";
import type { LibraryRow } from "@/lib/data/entries";
import { linkableSources } from "@/lib/data/source-links";

function row(overrides: Partial<LibraryRow> = {}): LibraryRow {
  return {
    id: 7,
    list_status: "reading",
    num_chapters_read: 41,
    entry_sources: [],
    media_titles: {
      id: 500,
      title: "Tower of God",
      num_chapters: 179,
      main_picture_url: null,
    },
    ...overrides,
  } as unknown as LibraryRow;
}

/** The cover: a plain link to the entry page, and the menu's trigger. */
function cardTrigger() {
  return screen.getByRole("link", { name: /^Tower of God$/ });
}

/** The touch-only overflow button that opens the sheet. */
function sheetButton() {
  return screen.getByRole("button", { name: /^Actions for/ });
}

/**
 * Radix opens a context menu on a real `contextmenu` event, which userEvent
 * produces from a right-click. This is the mouse surface.
 */
async function openMenu(entry: LibraryRow = row()) {
  const user = userEvent.setup();
  render(<EntryCard entry={entry} isPro />);
  await user.pointer({ keys: "[MouseRight]", target: cardTrigger() });
  return user;
}

/** The same actions, reached the way a phone reaches them. */
async function openSheet(entry: LibraryRow = row()) {
  const user = userEvent.setup();
  render(<EntryCard entry={entry} isPro />);
  await user.click(sheetButton());
  return user;
}

afterEach(() => {
  cleanup();
  // `restoreMocks` restores spies but leaves vi.fn() call history intact.
  saveProgressLocally.mockClear();
  toastError.mockClear();
});

describe("entry card quick-access menu", () => {
  it("stays closed until the card is tapped", () => {
    render(<EntryCard entry={row()} isPro />);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("opens a menu when the card is tapped", async () => {
    await openMenu();
    expect(await screen.findByRole("menu")).toBeInTheDocument();
  });

  /**
   * The scroll bug this guards.
   *
   * Radix's trigger opens from `pointerdown`, which on touch fires the moment
   * a finger lands — before the browser knows a swipe from a tap. Scrolling
   * the shelf opened a menu under the thumb on nearly every swipe.
   *
   * Opening moved to `click`, which a touch that turns into a scroll never
   * produces. A bare pointer-down must therefore leave the menu shut.
   */
  it("stays shut on pointer-down alone, so a swipe can scroll past", () => {
    render(<EntryCard entry={row()} isPro />);

    fireEvent.pointerDown(cardTrigger(), { button: 0, ctrlKey: false });

    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  // The same gesture end to end: press the card, drag away, release. No click
  // is produced, so nothing opens.
  it("stays shut when a press on a card is dragged away and released", async () => {
    const user = userEvent.setup();
    render(<EntryCard entry={row()} isPro />);

    await user.pointer([
      { keys: "[MouseLeft>]", target: cardTrigger() },
      { target: document.body },
      { keys: "[/MouseLeft]" },
    ]);

    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  /**
   * A keyboard has no right-click, so the actions reach it through the same
   * overflow button touch uses. It is `sr-only` on a fine pointer rather than
   * hidden, which keeps it in the tab order — a `hidden` button would leave
   * Shift+F10 as the only way in.
   *
   * jsdom applies no CSS, so what this can assert is that the button is in the
   * document, focusable and operable; the media-query gating is checked
   * against the built stylesheet instead.
   */
  it("reaches the actions from the keyboard, through the overflow button", async () => {
    const user = userEvent.setup();
    render(<EntryCard entry={row()} isPro />);

    sheetButton().focus();
    expect(sheetButton()).toHaveFocus();

    await user.keyboard("{Enter}");
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });

  it("is a plain link to the entry page", () => {
    render(<EntryCard entry={row()} isPro />);

    // Nothing is intercepted: the card navigates, and the menu is the
    // secondary gesture on top of it.
    expect(cardTrigger()).toHaveAttribute("href", "/entry/7");
    expect(cardTrigger()).not.toHaveAttribute("aria-haspopup");
  });

  /**
   * Watches whether the navigation survives a click.
   *
   * Listens on `document`, not on the element: React delegates to the root
   * container, so a listener bound to the anchor itself runs *before* the
   * onClick handler under test and would always see an uncancelled event.
   */
  function watchNavigation() {
    const seen: boolean[] = [];
    const onClick = (e: Event) => seen.push(e.defaultPrevented);
    document.addEventListener("click", onClick);
    return {
      get prevented() {
        return seen.at(-1) ?? null;
      },
      stop: () => document.removeEventListener("click", onClick),
    };
  }

  // The card navigates again. A left click must reach the entry page and must
  // not raise a menu on the way.
  it("navigates on a plain click, without opening a menu", async () => {
    const user = userEvent.setup();
    render(<EntryCard entry={row()} isPro />);
    const nav = watchNavigation();

    await user.click(cardTrigger());

    expect(nav.prevented).toBe(false);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    nav.stop();
  });

  // The whole point of keeping the href: these gestures must reach the
  // browser, with no menu opening over the top of them.
  it.each([
    ["cmd", "{Meta>}", "{/Meta}"],
    ["shift", "{Shift>}", "{/Shift}"],
  ])("leaves a %s-click to the browser", async (_name, down, up) => {
    const user = userEvent.setup();
    render(<EntryCard entry={row()} isPro />);
    const nav = watchNavigation();

    await user.keyboard(down);
    await user.click(cardTrigger());
    await user.keyboard(up);

    expect(nav.prevented).toBe(false);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    nav.stop();
  });

  // The destination the tap used to have is the menu's first item, so nothing
  // became unreachable — it just moved one tap further in.
  it("keeps the entry page one tap away, as a real link", async () => {
    await openMenu();

    const item = await screen.findByRole("menuitem", { name: /Go to entry/ });
    expect(item).toHaveAttribute("href", "/entry/7");
  });

  it("submits one more chapter, relative to what the library holds", async () => {
    const user = await openMenu();
    await user.click(
      await screen.findByRole("menuitem", { name: /Add 1 chapter/ }),
    );

    expect(saveProgressLocally).toHaveBeenCalledOnce();
    const formData = saveProgressLocally.mock.calls[0][1];
    expect(formData.get("entry_id")).toBe("7");
    // Relative, so a stale card cannot overwrite newer progress.
    expect(formData.get("increment")).toBe("1");
  });

  it("disables Add 1 chapter once every chapter is read", async () => {
    await openMenu(row({ num_chapters_read: 179 }));

    expect(
      await screen.findByRole("menuitem", { name: /Add 1 chapter/ }),
    ).toHaveAttribute("aria-disabled", "true");
  });

  it("allows Add 1 chapter on an ongoing series with no known total", async () => {
    await openMenu(
      row({
        num_chapters_read: 500,
        media_titles: {
          title: "Tower of God",
          num_chapters: null,
          main_picture_url: null,
        },
      } as unknown as Partial<LibraryRow>),
    );

    expect(
      await screen.findByRole("menuitem", { name: /Add 1 chapter/ }),
    ).not.toHaveAttribute("aria-disabled", "true");
  });

  it("offers completing a title that is being read", async () => {
    const user = await openMenu();
    await user.click(
      await screen.findByRole("menuitem", { name: "Mark as completed" }),
    );

    expect(saveProgressLocally).toHaveBeenCalledOnce();
    const formData = saveProgressLocally.mock.calls[0][1];
    expect(formData.get("entry_id")).toBe("7");
    expect(formData.get("list_status")).toBe("completed");
  });

  it("offers putting a title being read on hold, above completing it", async () => {
    const user = await openMenu();
    const items = (await screen.findAllByRole("menuitem")).map((i) => i.textContent);
    expect(items.indexOf("Put on hold")).toBe(items.indexOf("Mark as completed") - 1);

    await user.click(screen.getByRole("menuitem", { name: "Put on hold" }));
    expect(saveProgressLocally.mock.calls[0][1].get("list_status")).toBe("on_hold");
  });

  it("offers on hold only from reading", async () => {
    await openMenu(row({ list_status: "completed" }));
    await screen.findByRole("menuitem", { name: "Mark as reading" });
    expect(screen.queryByRole("menuitem", { name: "Put on hold" })).toBeNull();
  });

  it("offers re-reading a title that is already completed", async () => {
    const user = await openMenu(row({ list_status: "completed" }));
    await user.click(
      await screen.findByRole("menuitem", { name: "Mark as reading" }),
    );

    expect(saveProgressLocally.mock.calls[0][1].get("list_status")).toBe("reading");
  });

  it("shows only one status move, not the full list", async () => {
    await openMenu();

    await screen.findByRole("menuitem", { name: "Mark as completed" });
    expect(screen.queryByRole("menuitemradio")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("menuitem", { name: "Plan to read" }),
    ).not.toBeInTheDocument();
  });

  it("surfaces a failed save as a toast instead of silently dropping it", async () => {
    saveProgressLocally.mockResolvedValueOnce({
      ok: false,
      error: "MyAnimeList rejected the update",
    } as never);

    const user = await openMenu();
    await user.click(
      await screen.findByRole("menuitem", { name: /Add 1 chapter/ }),
    );

    await vi.waitFor(() =>
      expect(toastError).toHaveBeenCalledWith(
        "MyAnimeList rejected the update",
      ),
    );
  });

  it("does not toast an error when the save succeeds", async () => {
    const user = await openMenu();
    await user.click(
      await screen.findByRole("menuitem", { name: /Add 1 chapter/ }),
    );

    await vi.waitFor(() => expect(saveProgressLocally).toHaveBeenCalledOnce());
    expect(toastError).not.toHaveBeenCalled();
  });
});

describe("source shortcuts", () => {
  it("attaches a source with no url, leaving the details for later", async () => {
    await quickAddSource({ id: 7 }, 2);

    expect(addEntrySource).toHaveBeenCalledOnce();
    const formData = addEntrySource.mock.calls[0][1];
    expect(formData.get("entry_id")).toBe("7");
    expect(formData.get("source_id")).toBe("2");
    expect(formData.get("url")).toBeNull();
  });
});

describe("go-to shortcuts", () => {
  const withSource = (url: string | null) =>
    row({
      entry_sources: [
        { id: 3, url, is_primary: true, sources: { id: 1, name: "Tapas" } },
      ],
    } as unknown as Partial<LibraryRow>);

  it("always offers the in-app entry page", async () => {
    await openMenu();

    const link = await screen.findByRole("menuitem", { name: "Go to entry" });
    expect(link).toHaveAttribute("href", "/entry/7");
  });

  it("links an attached source that has a url", async () => {
    await openMenu(withSource("https://tapas.io/series/tog"));

    const link = await screen.findByRole("menuitem", { name: "Go to Tapas" });
    expect(link).toHaveAttribute("href", "https://tapas.io/series/tog");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("hides a source quick-added without a url", async () => {
    await openMenu(withSource(null));

    await screen.findByRole("menuitem", { name: "Go to entry" });
    expect(
      screen.queryByRole("menuitem", { name: "Go to Tapas" }),
    ).not.toBeInTheDocument();
  });

  it("keeps a url-less source reachable for editing", async () => {
    await openMenu(withSource(null));

    expect(
      await screen.findByRole("menuitem", { name: "Edit Tapas" }),
    ).toBeInTheDocument();
  });

  it("drops sources whose url is only whitespace", () => {
    const attached = [
      { id: 1, url: "   ", sources: { id: 1, name: "Tapas" } },
      { id: 2, url: "https://x.test", sources: { id: 2, name: "Webtoon" } },
    ] as unknown as LibraryRow["entry_sources"];

    expect(linkableSources(attached).map((es) => es.id)).toEqual([2]);
  });

  it("drops an attachment whose source did not join", () => {
    const attached = [
      { id: 1, url: "https://x.test", sources: null },
    ] as unknown as LibraryRow["entry_sources"];

    expect(linkableSources(attached)).toEqual([]);
  });
});

describe("nextStatus", () => {
  it("moves a title being read to completed", () => {
    expect(nextStatus("reading")).toEqual({
      value: "completed",
      label: "Mark as completed",
    });
  });

  it("offers a re-read once completed", () => {
    expect(nextStatus("completed")?.value).toBe("reading");
  });

  it.each(["on_hold", "dropped", "plan_to_read"])(
    "resumes reading from %s",
    (status) => {
      expect(nextStatus(status)).toEqual({
        value: "reading",
        label: "Start reading",
      });
    },
  );

  it("offers nothing for a status it does not know", () => {
    expect(nextStatus("something_else")).toBeNull();
  });
});

/**
 * The touch surface: the same actions, in a sheet rather than a popup.
 *
 * These assert the sheet carries and performs the identical list, since the
 * two surfaces render from one `useEntryCardActions` and the failure mode
 * worth guarding is them drifting apart.
 */
describe("the actions sheet", () => {
  it("does not exist until the overflow button is pressed", () => {
    render(<EntryCard entry={row()} isPro />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("opens from the overflow button", async () => {
    await openSheet();
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });

  it("names the card it belongs to", async () => {
    await openSheet();
    expect(
      await screen.findByRole("heading", { name: "Tower of God" }),
    ).toBeInTheDocument();
  });

  // The whole reason the action list is described once and rendered twice.
  it("carries the same actions the context menu does", async () => {
    const entry = row({
      entry_sources: [
        {
          id: 3,
          url: "https://tapas.io/x",
          is_primary: true,
          sources: { id: 1, name: "Tapas" },
        },
      ],
    } as Partial<LibraryRow>);

    await openMenu(entry);
    const fromMenu = screen
      .getAllByRole("menuitem")
      .map((n) => n.textContent?.trim());
    cleanup();

    await openSheet(entry);
    const sheet = await screen.findByRole("dialog");
    const fromSheet = [
      ...sheet.querySelectorAll("button[type='button'], a"),
    ].map((n) => n.textContent?.trim());

    expect(fromSheet).toEqual(fromMenu);
  });

  it("submits a chapter from the sheet", async () => {
    const user = await openSheet();

    await user.click(await screen.findByRole("button", { name: /Add 1 chapter/ }));

    await vi.waitFor(() => expect(saveProgressLocally).toHaveBeenCalled());
    const formData = saveProgressLocally.mock.calls[0][1];
    // Relative, so a stale card cannot overwrite newer progress.
    expect(formData.get("increment")).toBe("1");
  });

  it("closes once an action is taken, rather than sitting over the shelf", async () => {
    const user = await openSheet();

    await user.click(await screen.findByRole("button", { name: /Add 1 chapter/ }));

    await vi.waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
  });

  it("keeps the entry page reachable as a real link", async () => {
    await openSheet();
    const sheet = await screen.findByRole("dialog");

    expect(
      within(sheet).getByRole("link", { name: /Go to entry/ }),
    ).toHaveAttribute("href", "/entry/7");
  });

  it("disables Add 1 chapter at the end of a finished series", async () => {
    await openSheet(row({ num_chapters_read: 179 } as Partial<LibraryRow>));

    expect(
      await screen.findByRole("button", { name: /Add 1 chapter/ }),
    ).toBeDisabled();
  });
});

/**
 * The card's quick actions obey the same sync rules as the entry page.
 *
 * Both surfaces submit `saveProgressLocally`, so both have to agree about where an
 * edit goes. The menu and the sheet share `useEntryCardActions`, which is why
 * one rule covers all three places a chapter can be added.
 */
describe("quick actions and sync exclusions", () => {
  const anilistOnlyPaused = row({
    media_titles: {
      id: 500,
      title: "Tower of God",
      num_chapters: 179,
      main_picture_url: null,
      mal_media_id: null,
      anilist_media_id: 112348,
    },
    sync_to_anilist: false,
  } as unknown as Partial<LibraryRow>);

  it("offers the chapter action normally", async () => {
    await openMenu();
    expect(
      screen.getByRole("menuitem", { name: /Add 1 chapter/ }),
    ).not.toHaveAttribute("aria-disabled", "true");
  });

  // The one shape saveProgressLocally refuses outright: AniList has the title,
  // MyAnimeList does not, and AniList syncing is off. Offering it would be a
  // menu item that can only produce an error toast.
  it("disables it and says why when the edit has nowhere to go", async () => {
    await openMenu(anilistOnlyPaused);

    const item = screen.getByRole("menuitem", {
      name: /AniList syncing is off/,
    });
    expect(item).toHaveAttribute("aria-disabled", "true");
    expect(
      screen.queryByRole("menuitem", { name: /^Add 1 chapter$/ }),
    ).not.toBeInTheDocument();
  });

  it("applies the same rule in the sheet", async () => {
    // Same hook, so this is a guard against the two drifting rather than a
    // second implementation.
    await openSheet(anilistOnlyPaused);
    expect(
      screen.getByRole("button", { name: /AniList syncing is off/ }),
    ).toBeDisabled();
  });

  it("still allows an edit when only MyAnimeList is paused", async () => {
    // The local row leads and AniList is mirrored, so this must stay live.
    await openMenu(
      row({
        media_titles: {
          id: 500,
          title: "Tower of God",
          num_chapters: 179,
          main_picture_url: null,
          mal_media_id: 121496,
          anilist_media_id: 105398,
        },
        sync_to_mal: false,
      } as unknown as Partial<LibraryRow>),
    );

    expect(
      screen.getByRole("menuitem", { name: /Add 1 chapter/ }),
    ).not.toHaveAttribute("aria-disabled", "true");
  });
});

/**
 * AniList's reading links as quick actions, the way the entry page offers
 * them. Each test uses its own entry id: the lookup is cached per entry for
 * the life of the page, so a shared id would carry one test's answer into the
 * next.
 */
describe("AniList links in the card's actions", () => {
  function stubAniList(body: unknown, ok = true) {
    const fetchMock = vi.fn(async (url: string) => ({
      ok,
      url,
      json: async () => body,
    }));
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  }

  afterEach(() => {
    vi.unstubAllGlobals();
    addEntrySource.mockClear();
    setEntrySourceUrl.mockClear();
  });

  it("adds a source AniList links, with AniList's URL", async () => {
    stubAniList({
      add: [{ sourceId: 3, name: "Tappytoon", url: "https://www.tappytoon.com/en/book/x" }],
      fill: [],
    });
    const user = await openSheet(row({ id: 101 }));

    await user.click(
      await screen.findByRole("button", { name: "Add Tappytoon from AniList" }),
    );

    await waitFor(() => expect(addEntrySource).toHaveBeenCalled());
    const submitted = addEntrySource.mock.calls.at(-1)?.[1] as FormData;
    expect(submitted.get("source_id")).toBe("3");
    expect(submitted.get("url")).toBe("https://www.tappytoon.com/en/book/x");
  });

  it("fills an attached source's missing URL from AniList", async () => {
    stubAniList({
      add: [],
      fill: [{ attachedId: 55, sourceName: "Webtoon", url: "https://www.webtoons.com/en/x" }],
    });
    const entry = row({
      id: 102,
      entry_sources: [
        { id: 55, url: null, sources: { id: 2, name: "Webtoon" } },
      ] as unknown as LibraryRow["entry_sources"],
    });
    const user = await openSheet(entry);

    await user.click(
      await screen.findByRole("button", { name: "Use AniList link for Webtoon" }),
    );

    await waitFor(() => expect(setEntrySourceUrl).toHaveBeenCalled());
    const submitted = setEntrySourceUrl.mock.calls.at(-1)?.[1] as FormData;
    expect(submitted.get("id")).toBe("55");
    expect(submitted.get("url")).toBe("https://www.webtoons.com/en/x");
  });

  // The sheet stays mounted while closed, so without the open gate every card
  // on the shelf would ask AniList as soon as the page rendered.
  it("does not ask AniList until the sheet is opened", async () => {
    const fetchMock = stubAniList({ add: [], fill: [] });
    const user = userEvent.setup();
    render(<EntryCard entry={row({ id: 103 })} isPro />);

    expect(fetchMock).not.toHaveBeenCalled();
    await user.click(sheetButton());
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe(
      "/api/entries/103/anilist-links",
    );
  });

  // The context menu's component stays mounted too (Radix only unmounts its
  // content), so it needs the same gate as the sheet.
  it("does not ask AniList until the context menu is opened", async () => {
    const fetchMock = stubAniList({
      add: [{ sourceId: 3, name: "Tappytoon", url: "https://www.tappytoon.com/en/book/x" }],
      fill: [],
    });
    const user = userEvent.setup();
    render(<EntryCard entry={row({ id: 107 })} isPro />);

    expect(fetchMock).not.toHaveBeenCalled();
    await user.pointer({ keys: "[MouseRight]", target: cardTrigger() });
    expect(
      await screen.findByRole("menuitem", { name: "Add Tappytoon from AniList" }),
    ).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  // The usual sources are one-tap adds on the entry page now, as in the
  // iOS app; the card offers only what AniList links.
  it("offers no other adds when AniList has nothing", async () => {
    stubAniList({ add: [], fill: [] });
    await openSheet(row({ id: 104 }));

    expect(
      await screen.findByRole("button", { name: "Add source…" }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/from AniList/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add Tapas" })).toBeNull();
  });

  it("says when AniList has no links", async () => {
    stubAniList({ add: [], fill: [] });
    await openSheet(row({ id: 108 }));

    expect(
      await screen.findByRole("button", { name: "No links found on AniList" }),
    ).toBeDisabled();
  });

  it("says when AniList couldn't be checked", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false, json: async () => null })));
    await openSheet(row({ id: 109 }));

    expect(
      await screen.findByRole("button", { name: "Couldn't check AniList for links" }),
    ).toBeDisabled();
  });

  it("says it is checking AniList while the answer is on its way", async () => {
    vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {})));
    await openSheet(row({ id: 105 }));

    expect(
      await screen.findByRole("button", { name: /Checking AniList/ }),
    ).toBeDisabled();
  });

  it("does not offer a source the entry already has", async () => {
    stubAniList({
      add: [{ sourceId: 2, name: "Webtoon", url: "https://www.webtoons.com/en/x" }],
      fill: [],
    });
    const entry = row({
      id: 106,
      entry_sources: [
        { id: 60, url: "https://www.webtoons.com/en/x", sources: { id: 2, name: "Webtoon" } },
      ] as unknown as LibraryRow["entry_sources"],
    });
    await openSheet(entry);

    await waitFor(() =>
      expect(screen.queryByText(/Checking AniList/)).not.toBeInTheDocument(),
    );
    expect(screen.queryByText("Add Webtoon from AniList")).not.toBeInTheDocument();
  });
});

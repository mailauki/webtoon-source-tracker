import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

const { saveLibraryPrefs } = vi.hoisted(() => ({
  saveLibraryPrefs: vi.fn(async () => {}),
}));
vi.mock("@/app/actions/library-prefs", () => ({ saveLibraryPrefs }));
// The card pulls in the menu and the dialog, which reach through to
// server-only action modules. Same hoisted stubs as the menu suite.
vi.mock("@/app/actions/progress", () => ({
  updateProgress: vi.fn(async () => ({ ok: true, message: "Saved" })),
}));
vi.mock("@/app/actions/entry-sources", () => ({
  addEntrySource: vi.fn(async () => ({ message: "Source added." })),
  updateEntrySource: vi.fn(async () => ({ message: "Source updated." })),
  removeEntrySource: vi.fn(async () => ({ message: "Source removed." })),
}));
vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}));

import { CardPartsSection } from "@/app/settings/components/card-parts-section";
import { EntryCard } from "@/components/entry-card";
import { CardPartsProvider } from "@/components/card-parts-provider";
import { CARD_PARTS, resolveHiddenCardParts, type CardPart } from "@/lib/data/card-parts";
import type { LibraryRow } from "@/lib/data/entries";

type Attachment = LibraryRow["entry_sources"][number];

/**
 * One `entry_sources` row. Overrides are loosely typed on purpose: the row
 * shape comes from the PostgREST select, and these tests only ever set the few
 * fields the read button reads.
 */
function source(overrides: Record<string, unknown> = {}): Attachment {
  return {
    id: 1,
    url: "https://tapas.io/series/tog",
    is_primary: false,
    is_paid: false,
    is_official: true,
    is_hiatus: false,
    is_owned: false,
    chapters_owned: null,
    sources: { id: 1, name: "Tapas" },
    ...overrides,
  } as unknown as Attachment;
}

function row(
  sources: Attachment[] = [],
  title: {
    num_chapters?: number | null;
    mal_status?: string | null;
    nsfw?: string | null;
  } = {},
): LibraryRow {
  return {
    id: 7,
    list_status: "reading",
    num_chapters_read: 41,
    entry_sources: sources,
    media_titles: {
      title: "Tower of God",
      num_chapters: 179,
      main_picture_url: null,
      mal_status: "currently_publishing",
      ...title,
    },
  } as unknown as LibraryRow;
}

afterEach(() => {
  cleanup();
  saveLibraryPrefs.mockClear();
});

const LAYOUTS = ["grid", "row"] as const;

function renderCard(layout: (typeof LAYOUTS)[number], hidden: CardPart[]) {
  render(
    <CardPartsProvider hidden={hidden}>
      <EntryCard
        entry={row([source({ is_hiatus: true })])}
        layout={layout}
        isPro
      />
    </CardPartsProvider>,
  );
}

/** What each part puts on the card; a row draws its badges twice. */
const drawn: Record<CardPart, () => number> = {
  status: () => screen.queryAllByText("Reading").length,
  source: () => screen.queryAllByText("Tapas").length,
  progress: () => screen.queryAllByText("41 / 179").length,
  badges: () => screen.queryAllByText(/hiatus/i).length,
  read: () => screen.queryAllByRole("link", { name: "Read Tower of God on Tapas" }).length,
  actions: () => screen.queryAllByRole("button", { name: "Actions for Tower of God" }).length,
};

describe.each(LAYOUTS)("hidden card parts, %s layout", (layout) => {
  it.each(CARD_PARTS)("hides %s and nothing else", (part) => {
    renderCard(layout, [part]);

    for (const other of CARD_PARTS) {
      if (other === part) expect(drawn[other](), other).toBe(0);
      else expect(drawn[other](), other).toBeGreaterThan(0);
    }
  });

  it("still names and links the title with everything hidden", () => {
    renderCard(layout, [...CARD_PARTS]);

    expect(screen.getByRole("heading", { name: "Tower of God" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Tower of God" })).toBeInTheDocument();
  });
});

describe("resolveHiddenCardParts", () => {
  it("hides nothing without a preference, and ignores unknown names", () => {
    expect(resolveHiddenCardParts(undefined)).toEqual([]);
    expect(resolveHiddenCardParts(["read", "gone"])).toEqual(["read"]);
  });
});

describe("<CardPartsSection>", () => {
  it("shows hidden parts as off, and saves the whole list on each flip", async () => {
    render(<CardPartsSection initialHidden={["source"]} />);
    const source = screen.getByRole("checkbox", { name: "Show source" });
    const badges = screen.getByRole("checkbox", { name: "Show badges" });
    expect(source).not.toBeChecked();
    expect(badges).toBeChecked();

    await userEvent.click(badges);
    expect(badges).not.toBeChecked();
    expect(saveLibraryPrefs).toHaveBeenLastCalledWith({
      hiddenCardParts: ["source", "badges"],
    });

    await userEvent.click(source);
    await userEvent.click(badges);
    expect(saveLibraryPrefs).toHaveBeenLastCalledWith({ hiddenCardParts: [] });
  });
});

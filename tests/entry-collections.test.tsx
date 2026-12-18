import { cleanup, screen } from "@testing-library/react";
import type { ReactElement } from "react";

import { renderOnEntryPage } from "./helpers/edit-mode";

/** These tests drive the editing controls, so the page starts in edit mode. */
const render = (ui: ReactElement) => renderOnEntryPage(ui, { editing: true });
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

// The section imports the action module, which reaches server-only code.
const { addToCollection, removeFromCollection } = vi.hoisted(() => ({
  addToCollection: vi.fn<
    (prev: unknown, formData: FormData) => Promise<unknown>
  >(async () => ({ message: "Added." })),
  removeFromCollection: vi.fn<
    (prev: unknown, formData: FormData) => Promise<unknown>
  >(async () => ({ message: "Removed." })),
}));
vi.mock("@/app/actions/collections", () => ({
  addToCollection,
  removeFromCollection,
  createCollection: vi.fn(async () => ({ message: "Created." })),
  updateCollection: vi.fn(async () => ({ message: "Saved." })),
  deleteCollection: vi.fn(async () => ({ message: "Collection deleted." })),
}));

const { toastError } = vi.hoisted(() => ({ toastError: vi.fn() }));
vi.mock("sonner", () => ({
  toast: { error: toastError, success: vi.fn() },
}));

const { refresh } = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

import { EntryCollections } from "@/app/entry/[id]/components/entry-collections";
import type { CollectionTarget } from "@/lib/data/collection-items";

const TITLE_ID = 500;

const TARGETS: CollectionTarget[] = [
  {
    id: 11,
    name: "Comfort rereads",
    titleIds: [TITLE_ID],
    items: [{ id: 900, titleId: TITLE_ID }],
  },
  { id: 12, name: "To recommend", titleIds: [], items: [] },
];

afterEach(() => {
  cleanup();
  addToCollection.mockClear();
  removeFromCollection.mockClear();
  toastError.mockClear();
  refresh.mockClear();
});

describe("collections on the entry page", () => {
  it("lists the collections holding the title as rows", () => {
    render(<EntryCollections titleId={TITLE_ID} collections={TARGETS} />);

    expect(
      screen.getByRole("button", { name: "Remove from Comfort rereads" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Remove from To recommend" }),
    ).not.toBeInTheDocument();
  });

  it("offers only the other collections in the add select", () => {
    render(<EntryCollections titleId={TITLE_ID} collections={TARGETS} />);

    const select = screen.getByRole("combobox", { name: /Add to collection/ });
    expect(
      Array.from((select as HTMLSelectElement).options).map((o) => o.text),
    ).toEqual(["Choose…", "To recommend"]);
  });

  it("adds the title when a collection is picked", async () => {
    const user = userEvent.setup();
    render(<EntryCollections titleId={TITLE_ID} collections={TARGETS} />);

    await user.selectOptions(
      screen.getByRole("combobox", { name: /Add to collection/ }),
      "To recommend",
    );

    await vi.waitFor(() => expect(addToCollection).toHaveBeenCalledOnce());
    const formData = addToCollection.mock.calls[0][1] as FormData;
    expect(formData.get("collection_id")).toBe("12");
    expect(formData.get("title_id")).toBe(String(TITLE_ID));
    await vi.waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it("removes by item id", async () => {
    // The remove action keys on collection_items.id, not the title.
    const user = userEvent.setup();
    render(<EntryCollections titleId={TITLE_ID} collections={TARGETS} />);

    await user.click(
      screen.getByRole("button", { name: "Remove from Comfort rereads" }),
    );

    expect(removeFromCollection).toHaveBeenCalledOnce();
    const formData = removeFromCollection.mock.calls[0][1] as FormData;
    expect(formData.get("item_id")).toBe("900");
    expect(formData.get("collection_id")).toBe("11");
    expect(addToCollection).not.toHaveBeenCalled();
  });

  it("reports a failure without refreshing", async () => {
    addToCollection.mockResolvedValueOnce({
      error: "That title is already in this collection.",
    });

    const user = userEvent.setup();
    render(<EntryCollections titleId={TITLE_ID} collections={TARGETS} />);

    await user.selectOptions(
      screen.getByRole("combobox", { name: /Add to collection/ }),
      "To recommend",
    );

    await vi.waitFor(() =>
      expect(toastError).toHaveBeenCalledWith(
        "That title is already in this collection.",
      ),
    );
    expect(refresh).not.toHaveBeenCalled();
  });

  it("shows memberships without Remove or the add select until Edit", async () => {
    const user = userEvent.setup();
    renderOnEntryPage(<EntryCollections titleId={TITLE_ID} collections={TARGETS} />);

    expect(screen.getByText("Comfort rereads")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Remove from/ })).toBeNull();
    expect(screen.queryByRole("combobox", { name: /Add to collection/ })).toBeNull();

    await user.click(screen.getByRole("button", { name: "Edit" }));

    expect(
      screen.getByRole("button", { name: "Remove from Comfort rereads" }),
    ).toBeInTheDocument();
  });

  it("links to /discover to manage collections", () => {
    render(<EntryCollections titleId={TITLE_ID} collections={TARGETS} />);

    expect(
      screen.getByRole("link", { name: "Manage collections" }),
    ).toHaveAttribute("href", "/discover#your-collections");
  });

  it("explains itself when there are no collections at all", () => {
    render(<EntryCollections titleId={TITLE_ID} collections={[]} />);

    expect(
      screen.getByText(/haven't made any collections yet/i),
    ).toBeInTheDocument();
  });

  it("points at your collections on /discover when there are none yet", () => {
    // Making one navigates away, so this section links rather than owning a
    // dialog that would throw away the entry page.
    render(<EntryCollections titleId={TITLE_ID} collections={[]} />);

    expect(screen.getByRole("link", { name: /Make one/ })).toHaveAttribute(
      "href",
      "/discover#your-collections",
    );
  });
});

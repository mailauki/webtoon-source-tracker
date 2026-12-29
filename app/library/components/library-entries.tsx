"use client";

import { Block, List } from "konsta/react";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useTransition,
} from "react";

import { saveLibraryPrefs } from "@/app/actions/library-prefs";
import { EntryCard } from "@/components/entry-card";
import {
  SelectionBar,
  SelectToggle as SharedSelectToggle,
} from "@/components/selection-bar";
import { selectCandidates, type Official } from "@/lib/data/pick-random";
import {
  ALL,
  serializeSort,
  sortEntries,
  type Layout,
  type Publication,
  type Sort,
} from "@/lib/data/library-prefs";
import type { LibraryRow } from "@/lib/data/entries";
import type { CollectionTarget } from "@/lib/data/collection-items";
import type { Source } from "@/lib/data/rank-sources";
import { overlay, useOutbox } from "@/lib/progress/outbox";

/**
 * Status and source filtering, client-side.
 *
 * The filters used to live in `?status=` / `?source=`, where changing one
 * navigated and the server re-queried. Now that the choice is stored per user,
 * the URL is no longer the state — so a click has nothing to navigate to, and
 * the DB write is the only thing left to trigger a refresh. Awaiting a
 * round-trip before the grid moves would make every chip click feel broken.
 *
 * So the filtering moved here instead. Every field the chips filter on
 * (`list_status`, and each row's source slugs) already rides along on the rows
 * the page fetched, so narrowing them needs no extra query — the click is
 * instant and the save happens behind it.
 *
 * Search is deliberately NOT here. It briefly was — a field in the header
 * filtering these same rows — but finding a title you already track and
 * finding one to add are the same gesture, and only one of them belonged on
 * this page. Both now live at /search, which searches this shelf and the
 * MyAnimeList catalog off one term. The chips stay here, where the shelf is.
 *
 * The multi-select lives here too: this already owns the rows and spans the
 * header (where the Select button starts it) and the grid (where cards are
 * picked), and the chips have just narrowed the shelf to the set someone
 * wants to act on. See TODO.md, `TODO(bulk-edit)`.
 */

type Filters = {
  status: string;
  source: string;
  hideHiatus: boolean;
  ownedOnly: boolean;
  hideNsfw: boolean;
  /** Whether the series is still publishing; "" for both. */
  publication: Publication;
  /** Titles with an official (or unofficial) source; "" for both. */
  official: Official;
  /** Hide titles paid everywhere they are read. */
  hidePaid: boolean;
};
type State = Filters & { sort: Sort; layout: Layout };

/**
 * What the provider is seeded with. Both toggles are optional because off is
 * the default everywhere: a caller that has no stored preference — and every
 * caller that predates either toggle — should show the whole shelf.
 */
type InitialState = Omit<
  State,
  | "hideHiatus"
  | "ownedOnly"
  | "hideNsfw"
  | "layout"
  | "publication"
  | "official"
  | "hidePaid"
> & {
  official?: Official;
  hidePaid?: boolean;
  /** Optional like the toggles: no stored choice shows both. */
  publication?: Publication;
  hideHiatus?: boolean;
  ownedOnly?: boolean;
  hideNsfw?: boolean;
  /** Optional too: a caller that predates the list view gets the grid. */
  layout?: Layout;
};

type LibraryFilterContext = State & {
  /** Chip values are "" for All; stored as the explicit `all` sentinel. */
  setStatus: (value: string) => void;
  setSource: (value: string) => void;
  /** The hiatus toggle. Unlike the chips this is a boolean, not a sentinel. */
  setHideHiatus: (value: boolean) => void;
  /** The owned toggle. A boolean too, and positive where hiatus subtracts. */
  setOwnedOnly: (value: boolean) => void;
  /**
   * Ongoing or completed series only, or "" for both. A chip-style value
   * rather than two toggles: the two sides exclude each other, so both on
   * would be an empty shelf nobody asked for.
   */
  setPublication: (value: Publication) => void;
  /**
   * The adult-titles toggle, for a viewer who is allowed to see them at all.
   *
   * Unlike its siblings this one is also a setting — the same
   * `library_prefs.hide_nsfw` the Settings switch writes — because "keep
   * these off my shelf" is a standing preference, not a gesture. It is here
   * as well so it can be reached while browsing rather than only two pages
   * away, which is the whole point of a filter menu.
   */
  setHideNsfw: (value: boolean) => void;
  setOfficial: (value: Official) => void;
  setHidePaid: (value: boolean) => void;
  /**
   * Genre tag ids a title must all carry. Kept in this browser only, as the
   * iOS app keeps it on the device: `library_prefs` has no column for it.
   */
  genres: number[];
  setGenres: (value: number[]) => void;
  /**
   * False for an account under the age floor, which never receives adult rows
   * in the first place. The menu hides the item entirely when this is false:
   * a control that cannot change what is on screen is a dead control.
   */
  canSeeNsfw: boolean;
  setSort: (value: Sort) => void;
  /**
   * Grid of covers, or list of rows. Not a filter — it changes how the same
   * shelf is drawn, not which of it is shown — but it lives here for the same
   * reason the sort does: it is a stored per-user choice made in the menu
   * that the body has to act on, and the two sit in different parts of the
   * tree.
   */
  setLayout: (value: Layout) => void;
  pending: boolean;
  /**
   * The shelf the page fetched. Held here rather than passed to each consumer
   * so the filters and the rows they narrow travel together — the dice needs
   * both, and handing it a second copy of the array would leave two things to
   * keep in step.
   */
  entries: LibraryRow[];
  /**
   * The ids picked in select mode, or null when not selecting. A mode rather
   * than a checkbox per card: a card's tap is a link and its ⋯ opens a sheet,
   * and both are suppressed while this is non-null.
   */
  selected: Set<number> | null;
  setSelected: (value: Set<number> | null) => void;
};

/** The same key the iOS app stores its genre filter under. */
const GENRE_KEY = "genreFilter";

const FilterContext = createContext<LibraryFilterContext | null>(null);

/** Read the active filters from the chips. Must be inside LibraryFilters. */
export function useLibraryFilters(): LibraryFilterContext {
  const ctx = useContext(FilterContext);
  if (!ctx) {
    throw new Error("useLibraryFilters must be used within <LibraryFilters>");
  }
  return ctx;
}

/**
 * Holds the filter state for the chips and the grid.
 *
 * This wraps both because they sit in different parts of the tree — the status
 * chips render into the header slot, the grid into the page body — and a click
 * on either has to move the other.
 */
export function LibraryFilters({
  initial,
  entries = [],
  canSeeNsfw = false,
  children,
}: {
  initial: InitialState;
  /** The shelf, shared with every consumer of the filters. */
  entries?: LibraryRow[];
  /**
   * Whether this account may see adult titles at all. Defaults to false, so
   * a caller that predates the age gate shows no toggle rather than a
   * control that does nothing.
   */
  canSeeNsfw?: boolean;
  children: React.ReactNode;
}) {
  const [pending, startTransition] = useTransition();
  // Real state, not useOptimistic: optimistic state only survives its
  // transition, and it is discarded in favour of the prop when that settles.
  // Since the save deliberately does not revalidate, no re-render ever brings
  // a fresh `initial` — so the chip would snap back to the page-load value the
  // moment the write finished. Here the client is the source of truth for the
  // rest of the session, and the server value is only the seed.
  const [state, setState] = useState<State>({
    publication: "",
    hideHiatus: false,
    ownedOnly: false,
    hideNsfw: false,
    official: "",
    hidePaid: false,
    layout: "grid",
    ...initial,
  });
  const [selected, setSelected] = useState<Set<number> | null>(null);
  const [genres, setGenreState] = useState<number[]>([]);

  // Read after mount: the server render has no localStorage, and reading it
  // during the first render would make the two disagree.
  useEffect(() => {
    try {
      const saved = localStorage.getItem(GENRE_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- a one-time read of browser-only storage
      if (saved) setGenreState(saved.split(",").map(Number).filter(Boolean));
    } catch {}
  }, []);

  function setGenres(next: number[]) {
    setGenreState(next);
    try {
      localStorage.setItem(GENRE_KEY, next.join(","));
    } catch {}
  }

  function update(patch: Partial<Filters>) {
    setState((current) => ({ ...current, ...patch }));

    startTransition(async () => {
      // "" is the All chip; store it as the sentinel so "show everything"
      // stays distinct from "never chose". Booleans are stored as-is: the
      // toggle has only two states, so it needs no third sentinel.
      await saveLibraryPrefs(
        Object.fromEntries(
          Object.entries(patch).map(([k, v]) =>
            typeof v === "boolean" ? [k, v] : [k, v || ALL],
          ),
        ),
      );
    });
  }

  // Separate from `update`: sort is an object rather than a chip string, and
  // it has no All sentinel to normalise to.
  function updateSort(sort: Sort) {
    setState((current) => ({ ...current, sort }));
    startTransition(async () => {
      await saveLibraryPrefs({ sort: serializeSort(sort) });
    });
  }

  // Separate for the same reason: layout is stored as written and has no All
  // sentinel, since a shelf is always drawn some way.
  function updateLayout(layout: Layout) {
    setState((current) => ({ ...current, layout }));
    startTransition(async () => {
      await saveLibraryPrefs({ layout });
    });
  }

  return (
    <FilterContext
      value={{
        ...state,
        setStatus: (status) => update({ status }),
        setSource: (source) => update({ source }),
        setHideHiatus: (hideHiatus) => update({ hideHiatus }),
        setOwnedOnly: (ownedOnly) => update({ ownedOnly }),
        setPublication: (publication) => update({ publication }),
        setHideNsfw: (hideNsfw) => update({ hideNsfw }),
        setOfficial: (official) => update({ official }),
        setHidePaid: (hidePaid) => update({ hidePaid }),
        genres,
        setGenres,
        canSeeNsfw,
        setSort: updateSort,
        setLayout: updateLayout,
        pending,
        entries,
        selected,
        setSelected,
      }}
    >
      {children}
    </FilterContext>
  );
}

/**
 * The shelf: the server's rows, narrowed by the active chips and drawn in the
 * chosen layout — a grid of cover cards, or an inset list of rows.
 *
 * The empty states arrive as rendered nodes rather than a render function
 * taking `filtered`: this is a Client Component, and functions cannot cross
 * the server/client boundary. Only the *choice* between them depends on
 * client state, so the page supplies both and this picks.
 */
export function LibraryEntries({
  entries,
  catalog = [],
  collections,
  emptyUnfiltered,
  emptyFiltered,
  isPro,
}: {
  entries: LibraryRow[];
  catalog?: Source[];
  /** Select mode's "Add to collection". */
  collections?: CollectionTarget[];
  /** Nothing on the shelf at all. */
  emptyUnfiltered: React.ReactNode;
  /** Chips hid everything. */
  emptyFiltered: React.ReactNode;
  /** Owned chapters are Pro-only; passed straight through to each card. */
  isPro: boolean;
}) {
  const {
    status,
    source,
    hideHiatus,
    ownedOnly,
    hideNsfw,
    publication,
    official,
    hidePaid,
    genres,
    sort,
    layout,
    selected,
    setSelected,
  } = useLibraryFilters();

  // Progress edits made offline and not saved yet, shown as if they were:
  // filtered and sorted with everything else.
  const queued = useOutbox();
  const shelf =
    queued.length === 0
      ? entries
      : entries.map((e) => overlay(e, queued, e.media_titles.num_chapters));

  // The same function the dice draws from, so the shelf and the roll can never
  // disagree about which titles a chip selection covers.
  const visible = selectCandidates(shelf, {
    status,
    source,
    hideHiatus,
    ownedOnly,
    hideNsfw,
    publication,
    official,
    hidePaid,
    genres,
  });
  const ordered = sortEntries(visible, sort);

  if (visible.length === 0) {
    const narrowed =
      status ||
      source ||
      hideHiatus ||
      ownedOnly ||
      hideNsfw ||
      publication ||
      official ||
      hidePaid ||
      genres.length > 0;
    return <>{narrowed ? emptyFiltered : emptyUnfiltered}</>;
  }

  function toggle(id: number) {
    const next = new Set(selected);
    if (!next.delete(id)) next.add(id);
    setSelected(next);
  }

  const cards = ordered.map((entry) => (
    <EntryCard
      key={entry.id}
      entry={entry}
      layout={layout}
      catalog={catalog}
      isPro={isPro}
      selection={
        selected
          ? {
              checked: selected.has(entry.id),
              onToggle: () => toggle(entry.id),
            }
          : undefined
      }
    />
  ));

  return (
    <>
      {layout === "row" ? (
        <List strong inset dividers>
          {cards}
        </List>
      ) : (
        <Block className="grid grid-cols-2 items-stretch gap-3 @min-[37.5rem]:grid-cols-3 @min-[37.5rem]:gap-5 @min-[60rem]:grid-cols-4 @min-[75rem]:grid-cols-5">
          {cards}
        </Block>
      )}

      {selected ? (
        <SelectionBar
          selectable={ordered.map((e) => e.id)}
          selected={selected}
          setSelected={setSelected}
          sources={catalog}
          collections={collections}
          facts={
            new Map(
              ordered.map((e) => [
                e.id,
                {
                  titleId: e.media_titles.id,
                  status: e.list_status,
                  score: e.score,
                  sources: e.entry_sources.flatMap((es) =>
                    es.sources
                      ? [
                          {
                            id: es.sources.id,
                            isPrimary: es.is_primary,
                            isOfficial: es.is_official,
                            isPaid: es.is_paid,
                            isHiatus: es.is_hiatus,
                            isOwned: es.is_owned,
                          },
                        ]
                      : [],
                  ),
                },
              ]),
            )
          }
        />
      ) : null}
    </>
  );
}

/** The library's Select button, bound to the provider's selection. */
export function SelectToggle() {
  const { selected, setSelected } = useLibraryFilters();
  return <SharedSelectToggle selected={selected} setSelected={setSelected} />;
}

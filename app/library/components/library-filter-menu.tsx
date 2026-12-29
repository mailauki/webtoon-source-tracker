"use client";

import { LayoutGrid, List, ListFilter, X } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";

import { Switch, textButtonClass } from "@/components/grouped-list";
import { useLibraryFilters } from "./library-entries";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  resolvePublication,
  SORT_OPTIONS,
  type Layout,
  type Publication,
  type SortKey,
} from "@/lib/data/library-prefs";
import { genresOf, resolveOfficial, selectCandidates } from "@/lib/data/pick-random";
import { cn } from "@/lib/utils";
import { Button, Glass, Panel, Segmented, SegmentedButton } from "konsta/react";

export type FilterChip = { value: string; label: string; count?: number };

/**
 * The Series choices. "Completed" is finished or discontinued on MyAnimeList
 * — no more chapters coming — and "Ongoing" is everything still running,
 * including a series paused upstream. See matchesPublication.
 */
const PUBLICATION_OPTIONS: { value: Publication; label: string }[] = [
  { value: "", label: "All" },
  { value: "ongoing", label: "Ongoing" },
  { value: "completed", label: "Completed" },
];

const OFFICIAL_OPTIONS = [
  { value: "", label: "All" },
  { value: "official", label: "Official" },
  { value: "unofficial", label: "Unofficial" },
];

const chipClass = (selected: boolean) =>
  cn(
    "inline-flex min-h-11 items-center gap-1.5 rounded-full px-[18px] text-[15px] font-semibold leading-5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card",
    selected
      ? "bg-primary text-primary-foreground"
      : "bg-secondary text-secondary-foreground hover:bg-secondary/70",
  );

const groupLabelClass =
  "text-[13px] font-semibold leading-[18px] text-muted-foreground";

/**
 * One-of-many chips, as a radio group. Re-picking the active chip does
 * nothing: a chip that unset the thing it shows as chosen is a trap, and the
 * guard also saves a write that would change nothing.
 */
function ChipGroup({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: FilterChip[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="grid gap-2.5">
      <span className={groupLabelClass}>{label}</span>
      <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <button
              key={option.value || "all"}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => !selected && onChange(option.value)}
              className={chipClass(selected)}
            >
              {option.label}
              {typeof option.count === "number" ? (
                <span className="tabular-nums opacity-70">{option.count}</span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------------ */
/* The wide-screen sidebar's open state                                     */
/* ------------------------------------------------------------------------ */

const SIDEBAR_KEY = "library-filter-sidebar";
const sidebarListeners = new Set<() => void>();

function readSidebar(): boolean {
  try {
    return localStorage.getItem(SIDEBAR_KEY) === "open";
  } catch {
    return false;
  }
}

function subscribeSidebar(listener: () => void) {
  sidebarListeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    sidebarListeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/**
 * Whether the filter sidebar is open, from lg up. Closed by default, and
 * remembered on this device: it is a question of how wide this screen is,
 * which another device does not share.
 */
// ponytail: localStorage, so a load with it open draws it a frame after the
// shelf. An account preference (server-rendered) if that jump matters.
export function useFilterSidebar(): [boolean, (open: boolean) => void] {
  const open = useSyncExternalStore(subscribeSidebar, readSidebar, () => false);
  return [
    open,
    (next) => {
      try {
        if (next) localStorage.setItem(SIDEBAR_KEY, "open");
        else localStorage.removeItem(SIDEBAR_KEY);
      } catch {
        return; // Nowhere to remember it, so it cannot open.
      }
      for (const listener of sidebarListeners) listener();
    },
  ];
}

/**
 * The width from which the filters are a sidebar rather than a sheet: lg.
 * At md the panel left the shelf two columns and squeezed the status tabs.
 */
const SIDEBAR_QUERY = "(min-width: 1024px)";

/* ------------------------------------------------------------------------ */
/* The filters themselves, shared by the sheet and the sidebar              */
/* ------------------------------------------------------------------------ */

/**
 * What both filter surfaces show around the filters: how many are on, how
 * many titles pass, and the one action that clears them.
 */
function useFilterSummary() {
  const filters = useLibraryFilters();
  const {
    status,
    setStatus,
    source,
    setSource,
    hideHiatus,
    setHideHiatus,
    ownedOnly,
    setOwnedOnly,
    publication,
    setPublication,
    hideNsfw,
    setHideNsfw,
    official,
    setOfficial,
    hidePaid,
    setHidePaid,
    genres,
    setGenres,
    entries,
  } = filters;

  const extras = [
    source,
    publication,
    official,
    genres.length > 0,
    hideHiatus,
    ownedOnly,
    hidePaid,
    hideNsfw,
  ].filter(Boolean).length;

  // The same function the grid narrows with, so the count and the shelf
  // can never disagree.
  const shown = selectCandidates(entries, {
    status,
    source,
    hideHiatus,
    ownedOnly,
    hideNsfw,
    publication,
    official,
    hidePaid,
    genres,
  }).length;

  function clearAll() {
    // One patch per filter: each setter persists what it changed, so clearing
    // is a few small writes rather than a special-case action on the server,
    // and a filter already off is not written at all.
    if (status) setStatus("");
    if (source) setSource("");
    if (publication) setPublication("");
    if (hideHiatus) setHideHiatus(false);
    if (ownedOnly) setOwnedOnly(false);
    if (hideNsfw) setHideNsfw(false);
    if (official) setOfficial("");
    if (hidePaid) setHidePaid(false);
    if (genres.length > 0) setGenres([]);
  }

  return {
    ...filters,
    extras,
    // The status is named on the trigger rather than counted.
    anyActive: Boolean(status) || extras > 0,
    shown,
    clearAll,
  };
}

/**
 * Every filter as chips and switches, then the sort. The status only when
 * `statusChips` is given, and then only below md: from md up the status is
 * the tabs above the shelf (StatusTabs).
 */
function FilterFields({
  sources,
  statusChips,
}: {
  sources: FilterChip[];
  statusChips?: FilterChip[];
}) {
  const {
    status,
    setStatus,
    source,
    setSource,
    hideHiatus,
    setHideHiatus,
    ownedOnly,
    setOwnedOnly,
    publication,
    setPublication,
    hideNsfw,
    setHideNsfw,
    canSeeNsfw,
    official,
    setOfficial,
    hidePaid,
    setHidePaid,
    genres,
    setGenres,
    entries,
    sort,
    setSort,
  } = useLibraryFilters();

  const sourceChips: FilterChip[] = [
    { value: "", label: "All sources" },
    { value: "none", label: "No source" },
    ...sources,
  ];

  const sortOption =
    SORT_OPTIONS.find((o) => o.key === sort.key) ?? SORT_OPTIONS[0];

  // The genres on the shelf, A–Z: one that no title carries filters to nothing.
  const shelfGenres = [
    ...new Map(
      entries.flatMap(genresOf).map((g) => [g.id, g.name] as const),
    ),
  ].sort((a, b) => a[1].localeCompare(b[1]));

  const toggles: { label: string; on: boolean; set: (v: boolean) => void }[] = [
    { label: "Hide hiatus", on: hideHiatus, set: setHideHiatus },
    { label: "Owned only", on: ownedOnly, set: setOwnedOnly },
    // Hides a title only once every source is paid: one free source is a
    // free read.
    { label: "Hide paid", on: hidePaid, set: setHidePaid },
    // Only for an account that may see adult titles at all: one under the age
    // floor never receives those rows, so the switch could change nothing.
    // It writes the same preference the Settings switch does.
    ...(canSeeNsfw
      ? [{ label: "Hide adult titles", on: hideNsfw, set: setHideNsfw }]
      : []),
  ];

  return (
    <>
      {statusChips ? (
        <div className="md:hidden">
          <ChipGroup label="Status" options={statusChips} value={status} onChange={setStatus} />
        </div>
      ) : null}
      <ChipGroup label="Source" options={sourceChips} value={source} onChange={setSource} />
      {/* Whether the series itself is still publishing, which the status
          cannot say: that is the reader's own progress. */}
      <ChipGroup
        label="Series"
        options={PUBLICATION_OPTIONS}
        value={publication}
        onChange={(value) => setPublication(resolvePublication(value))}
      />
      <ChipGroup
        label="Official"
        options={OFFICIAL_OPTIONS}
        value={official}
        onChange={(value) => setOfficial(resolveOfficial(value))}
      />

      {/* Any number at once, and a title must carry them all. */}
      {shelfGenres.length > 0 ? (
        <div className="grid gap-2.5">
          <span className={groupLabelClass}>Genres</span>
          <div role="group" aria-label="Genres" className="flex flex-wrap gap-2">
            {shelfGenres.map(([id, name]) => {
              const on = genres.includes(id);
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={on}
                  onClick={() =>
                    setGenres(on ? genres.filter((g) => g !== id) : [...genres, id])
                  }
                  className={chipClass(on)}
                >
                  {name}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      <div className="divide-y divide-border overflow-hidden rounded-2xl bg-background">
        {toggles.map((toggle) => (
          <div key={toggle.label} className="flex min-h-11 items-center gap-3 px-4 py-2">
            <span aria-hidden className="flex-1 text-[17px]">
              {toggle.label}
            </span>
            <Switch
              on={toggle.on}
              label={toggle.label}
              onClick={() => toggle.set(!toggle.on)}
            />
          </div>
        ))}
      </div>

      <ChipGroup
        label="Sort by"
        options={SORT_OPTIONS.map((o) => ({ value: o.key, label: o.label }))}
        value={sort.key}
        // Changing the key keeps the direction: switching from
        // newest-updated to newest-added is one decision.
        onChange={(key) => setSort({ ...sort, key: key as SortKey })}
      />
      {/* Worded in the active key's own terms — "Oldest"/"Newest" for a
          date, "A–Z" for a title — rather than "ascending". */}
      <ChipGroup
        label="Order"
        options={[
          { value: "desc", label: `${sortOption.desc} first` },
          { value: "asc", label: `${sortOption.asc} first` },
        ]}
        value={sort.direction}
        onChange={(direction) =>
          setSort({ ...sort, direction: direction as "asc" | "desc" })
        }
      />
    </>
  );
}

/**
 * The filter trigger and, below lg, the sheet it opens: a bottom sheet on a
 * phone and a centred one on a tablet, with chips for each choice and
 * switches for the show/hide toggles. From lg up the same trigger opens and
 * closes the sidebar instead (LibraryFilterSidebar).
 *
 * Changes apply as they are made — the grid moves behind the sheet and each
 * choice is saved on its own — so "Show N series" and Done only close it.
 *
 * The trigger names the chosen status beside its icon and counts the other
 * filters that are on, so both stay legible from outside the sheet. From md
 * up the status is the tabs above the shelf instead (StatusTabs), so the
 * sheet's status chips and the trigger's label hide there.
 */
export function LibraryFilterMenu({
  sources,
  statuses,
  total,
}: {
  sources: FilterChip[];
  statuses: FilterChip[];
  /** Every title on the shelf, for "All". */
  total: number;
}) {
  const { status, pending, extras, anyActive, shown, clearAll } = useFilterSummary();
  const [open, setOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useFilterSidebar();

  const statusChips: FilterChip[] = [{ value: "", label: "All", count: total }, ...statuses];
  const statusLabel = status ? statusChips.find((c) => c.value === status)?.label : undefined;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Glass className="rounded-full">
        <DialogTrigger asChild>
          <Button
            rounded
            clear
            className={cn(
              "h-10 gap-2 px-3 text-foreground",
              sidebarOpen && "lg:bg-primary lg:text-primary-foreground",
            )}
            disabled={pending}
            aria-label={`Filters${statusLabel ? `: ${statusLabel}` : ""}${extras ? `, ${extras} active` : ""}`}
            onClick={(event) => {
              // From lg up the filters are the sidebar: toggle it, and keep
              // Radix from opening the sheet as well.
              if (window.matchMedia?.(SIDEBAR_QUERY).matches) {
                event.preventDefault();
                setSidebarOpen(!sidebarOpen);
              }
            }}
          >
            <ListFilter aria-hidden className="size-5" />
            {statusLabel ? (
              <span className="text-[15px] font-semibold md:hidden">{statusLabel}</span>
            ) : null}
            {extras ? (
              <span className="rounded-full bg-background/25 px-1.5 text-[13px] font-semibold tabular-nums">
                {extras}
              </span>
            ) : null}
          </Button>
        </DialogTrigger>
      </Glass>

      <DialogContent
        showCloseButton={false}
        aria-describedby={undefined}
        className={cn(
          "flex max-h-[85vh] flex-col gap-0 overflow-hidden bg-card p-0 text-base text-foreground shadow-[0_8px_24px_rgba(0,0,0,0.12)] ring-0 sm:max-w-[440px] sm:rounded-[20px] dark:shadow-[0_8px_24px_rgba(0,0,0,0.6)]",
          // A bottom sheet on a phone.
          "max-sm:top-auto max-sm:bottom-0 max-sm:max-w-full max-sm:translate-y-0 max-sm:rounded-none max-sm:rounded-t-[20px]",
        )}
      >
        <div className="grid gap-1 px-4 pt-2">
          <div aria-hidden className="mx-auto h-[5px] w-9 rounded-full bg-border sm:hidden" />
          <div className="grid grid-cols-[1fr_auto_1fr] items-center">
            {/* Only when there is something to clear: a permanently visible
                Reset on an unfiltered shelf is a dead control. */}
            {anyActive ? (
              <button
                type="button"
                onClick={clearAll}
                className={cn(textButtonClass, "justify-self-start")}
              >
                Reset
              </button>
            ) : (
              <span />
            )}
            <DialogTitle className="text-[17px] font-semibold leading-[22px]">
              Filters
            </DialogTitle>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className={cn(textButtonClass, "justify-self-end font-semibold")}
            >
              Done
            </button>
          </div>
        </div>

        <div className="grid gap-5 overflow-y-auto px-4 pt-3 pb-4">
          <FilterFields sources={sources} statusChips={statusChips} />
        </div>

        <div className="border-t border-border px-4 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <Button
            type="button"
            onClick={() => setOpen(false)}
            className="h-11 w-full rounded-[10px] text-[17px] font-semibold"
          >
            Show {shown} series
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/**
 * The filters as Konsta's floating side panel, from lg up, opened and closed
 * by the filter trigger. It sits below the fixed header, and while it is open
 * the page makes room for it (Main pads its left side), so the shelf narrows
 * and the grid drops a column rather than hiding behind it.
 *
 * The same fields as the sheet, minus the status (the tabs above the shelf)
 * and minus Done and "Show N series": nothing covers the shelf, so there is
 * nothing to dismiss.
 */
export function LibraryFilterSidebar({ sources }: { sources: FilterChip[] }) {
  const [open, setOpen] = useFilterSidebar();
  const { anyActive, shown, clearAll } = useFilterSummary();

  // Read by Main, which pads the page by the panel's width while it is open.
  useEffect(() => {
    if (!open) return;
    document.documentElement.dataset.filterSidebar = "";
    return () => {
      delete document.documentElement.dataset.filterSidebar;
    };
  }, [open]);

  return (
    <Panel
      component="aside"
      side="left"
      floating
      backdrop={false}
      opened={open}
      aria-label="Filters"
      aria-hidden={!open}
      inert={!open}
      className="hidden flex-col lg:top-24 lg:flex"
    >
      <div className="flex items-center gap-2 px-4 pt-4 pb-2">
        <div className="grid flex-1">
          <h2 className="text-[17px] font-semibold leading-[22px]">Filters</h2>
          <span className="text-[13px] text-muted-foreground tabular-nums">
            {shown} series
          </span>
        </div>
        {anyActive ? (
          <button type="button" onClick={clearAll} className={textButtonClass}>
            Reset
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Close filters"
          className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-secondary"
        >
          <X aria-hidden className="size-4" />
        </button>
      </div>
      <div className="grid gap-5 overflow-y-auto px-4 pt-1 pb-4">
        <FilterFields sources={sources} />
      </div>
    </Panel>
  );
}

/**
 * Grid or list, as the design's segmented control beside the filters. Not a
 * filter — it changes how the same shelf is drawn — so it is not counted on
 * the filter trigger.
 */
export function LayoutToggle() {
  const { layout, setLayout } = useLibraryFilters();
  const options: { value: Layout; label: string; Icon: typeof LayoutGrid }[] = [
    { value: "grid", label: "Grid view", Icon: LayoutGrid },
    { value: "row", label: "List view", Icon: List },
  ];

  return (
    <div role="radiogroup" aria-label="View">
      <Segmented strong rounded>
        {options.map(({ value, label, Icon }) => (
          <SegmentedButton
            key={value}
            type="button"
            role="radio"
            aria-checked={layout === value}
            aria-label={label}
            onClick={() => layout !== value && setLayout(value)}
            active={layout === value}
          >
            <Icon aria-hidden className="size-5" />
          </SegmentedButton>
        ))}
      </Segmented>
    </div>
  );
}

/**
 * The shelf by status, as tabs with counts: the way a list client lays out
 * "My List". Only from md up, where the row has room for every tab; on a
 * phone the status is in the filter sheet and named on its trigger. A status
 * with nothing in it has no tab.
 */
export function StatusTabs({
  statuses,
  total,
}: {
  statuses: FilterChip[];
  /** Every title on the shelf, for "All". */
  total: number;
}) {
  const { status, setStatus, pending } = useLibraryFilters();
  const tabs: FilterChip[] = [{ value: "", label: "All", count: total }, ...statuses];

  return (
    // Its own full-width row at the top of the shelf, on the cards' 16px
    // inset, scrolling sideways should a narrow window still cut it off.
    <div className="hidden overflow-x-auto px-4 [scrollbar-width:none] md:block">
      <Segmented strong rounded role="tablist" aria-label="Status" className="max-w-4xl">
        {tabs.map((tab) => (
          <SegmentedButton
            key={tab.value || "all"}
            type="button"
            role="tab"
            aria-selected={status === tab.value}
            active={status === tab.value}
            disabled={pending}
            // The active tab is already chosen: pressing it again saves nothing.
            onClick={() => status !== tab.value && setStatus(tab.value)}
            className="gap-1.5 px-3 whitespace-nowrap"
          >
            {tab.label}
            {tab.count !== undefined ? (
              <span className="text-[13px] tabular-nums opacity-60">{tab.count}</span>
            ) : null}
          </SegmentedButton>
        ))}
      </Segmented>
    </div>
  );
}

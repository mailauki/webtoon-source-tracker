"use client";

import { LayoutGrid, List, SlidersHorizontal } from "lucide-react";
import { useState } from "react";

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
import { Button, Glass, Segmented, SegmentedButton } from "konsta/react";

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

/**
 * Every library filter, as the design's filter sheet: a bottom sheet on a
 * phone and a centred one on a wide screen, with chips for each choice and
 * switches for the show/hide toggles.
 *
 * Changes apply as they are made — the grid moves behind the sheet and each
 * choice is saved on its own — so "Show N series" and Done only close it.
 *
 * The status is not here: it is the status tabs beside this trigger
 * (StatusTabs), as in a list client's "My List". The trigger counts the
 * filters that are on, so they stay legible from outside the sheet.
 */
export function LibraryFilterMenu({ sources }: { sources: FilterChip[] }) {
  const {
    status,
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
    pending,
  } = useLibraryFilters();
  const [open, setOpen] = useState(false);

  const sourceChips: FilterChip[] = [
    { value: "", label: "All sources" },
    { value: "none", label: "No source" },
    ...sources,
  ];

  const sortOption =
    SORT_OPTIONS.find((o) => o.key === sort.key) ?? SORT_OPTIONS[0];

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
  const anyActive = extras > 0;

  // The same function the grid narrows with, so the button's count and the
  // shelf behind it can never disagree.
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

  // The genres on the shelf, A–Z: one that no title carries filters to nothing.
  const shelfGenres = [
    ...new Map(
      entries.flatMap(genresOf).map((g) => [g.id, g.name] as const),
    ),
  ].sort((a, b) => a[1].localeCompare(b[1]));

  function clearAll() {
    // One patch per filter: each setter persists what it changed, so clearing
    // is a few small writes rather than a special-case action on the server,
    // and a filter already off is not written at all.
    if (source) setSource("");
    if (publication) setPublication("");
    if (hideHiatus) setHideHiatus(false);
    if (ownedOnly) setOwnedOnly(false);
    if (hideNsfw) setHideNsfw(false);
    if (official) setOfficial("");
    if (hidePaid) setHidePaid(false);
    if (genres.length > 0) setGenres([]);
  }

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
    <Dialog open={open} onOpenChange={setOpen}>
      <Glass className="rounded-full">
        <DialogTrigger asChild>
          <Button
            rounded
            clear
            className="h-10 gap-2 px-3 text-foreground"
            disabled={pending}
            aria-label={`Filters${extras ? `, ${extras} active` : ""}`}
          >
            <SlidersHorizontal aria-hidden className="size-5" />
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
          <ChipGroup label="Source" options={sourceChips} value={source} onChange={setSource} />
          {/* Whether the series itself is still publishing, which the status
              chips cannot say: those are the reader's own progress. */}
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
 * "My List". The status is the filter a reader changes most, so it sits on
 * the shelf rather than in the sheet. A status with nothing in it has no tab.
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
    // Its own full-width row at the top of the shelf, starting on the
    // cards' 16px inset and scrolling sideways to the screen edge, so the next
    // tab is visibly cut off there: the cue that there are more.
    <div className="overflow-x-auto px-4 [scrollbar-width:none]">
      <Segmented strong rounded role="tablist" aria-label="Status" className="w-max">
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

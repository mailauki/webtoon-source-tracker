import { LayoutToggle, LibraryFilterMenu, StatusTabs, type FilterChip } from "./library-filter-menu";
import { SelectToggle } from "./library-entries";

/**
 * The shelf's controls, for the navbar's subnavbar: the status tabs, then the
 * filter sheet, the view switch and select. One row, since the subnavbar has
 * one row's height; the tabs scroll when they run out of room.
 */
export function LibraryToolbar({
  statuses,
  sources,
  total,
}: {
  statuses: FilterChip[];
  sources: FilterChip[];
  total: number;
}) {
  return (
    <div className="flex w-full min-w-0 items-center gap-2">
      <StatusTabs statuses={statuses} total={total} />
      <LibraryFilterMenu sources={sources} />
      <LayoutToggle />
      <SelectToggle />
    </div>
  );
}

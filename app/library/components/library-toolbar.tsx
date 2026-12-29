import { LayoutToggle, LibraryFilterMenu, type FilterChip } from "./library-filter-menu";
import { SelectToggle } from "./library-entries";

/**
 * The shelf's controls, for the navbar's subnavbar: the filter sheet, the
 * view switch and select. The status tabs are not here: the subnavbar is one
 * fixed row, and beside these controls the tabs got about a third of a
 * phone's width — room for "All" and nothing else. See StatusTabs.
 */
export function LibraryToolbar({ sources }: { sources: FilterChip[] }) {
  return (
    <div className="flex w-full items-center gap-2">
      <div className="flex grow">
        <LibraryFilterMenu sources={sources} />
      </div>
      <LayoutToggle />
      <SelectToggle />
    </div>
  );
}

import { LayoutToggle, LibraryFilterMenu } from "./library-filter-menu";
import { SelectToggle } from "./library-entries";

/**
 * The shelf's controls, for the navbar's subnavbar: the filter sheet (which
 * holds the status on a phone), the view switch and select. The status tabs
 * are not here: the subnavbar is one fixed row, too narrow beside these
 * controls for them. See StatusTabs.
 */
export function LibraryToolbar(props: Parameters<typeof LibraryFilterMenu>[0]) {
  return (
    <div className="flex w-full items-center gap-2">
      <div className="flex grow">
        <LibraryFilterMenu {...props} />
      </div>
      <LayoutToggle />
      <SelectToggle />
    </div>
  );
}

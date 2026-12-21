import { LayoutToggle, LibraryFilterMenu } from "./library-filter-menu";
import { SelectToggle } from "./library-entries";

/**
 * The shelf's controls, for the navbar's subnavbar: the filter sheet, the
 * view switch and select.
 */
export function LibraryToolbar(props: React.ComponentProps<typeof LibraryFilterMenu>) {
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

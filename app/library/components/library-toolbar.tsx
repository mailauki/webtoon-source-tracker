import Link from "next/link";
import { Search } from "lucide-react";

import { LayoutToggle, LibraryFilterMenu } from "@/components/library-filter-menu";
import { SelectToggle } from "@/components/library-grid";

/**
 * One sticky row of controls, as the design's toolbar: search, the filter
 * sheet, the view switch and select. Sticky so the shelf's controls stay one
 * tap away however far down it the reader is.
 */
export function LibraryToolbar(props: React.ComponentProps<typeof LibraryFilterMenu>) {
  return (
    <div className="sticky top-15 z-30 -mx-4 flex items-center gap-2 bg-background/85 px-4 py-2 backdrop-blur">
      <Link
        href="/search"
        className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-[10px] bg-secondary px-3 text-[17px] text-muted-foreground transition-colors hover:bg-secondary/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Search aria-hidden className="size-5 shrink-0" />
        <span className="truncate">Search</span>
      </Link>
      <LibraryFilterMenu {...props} />
      <LayoutToggle />
      <SelectToggle />
    </div>
  );
}

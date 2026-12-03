import Link from "next/link";
import { ChevronRight, LayoutGrid } from "lucide-react";

import { Group, rowClass } from "@/components/grouped-list";
import { cn } from "@/lib/utils";

/** The one-row way into /discover/categories. */
export function CategoryBanner() {
  return (
    <Group>
      <Link
        href="/discover/categories"
        className={cn(
          rowClass,
          "transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
        )}
      >
        <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-primary text-primary-foreground">
          <LayoutGrid aria-hidden className="size-5" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="font-semibold">Browse by category</span>
          <span className="text-[13px] leading-[18px] text-muted-foreground">
            Genre, trope, theme or type
          </span>
        </span>
        <ChevronRight aria-hidden className="size-5 text-muted-foreground" />
      </Link>
    </Group>
  );
}

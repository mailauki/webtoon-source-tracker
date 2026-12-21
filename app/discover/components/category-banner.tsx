"use client";

import { LayoutGrid } from "lucide-react";
import { List, ListItem } from "konsta/react";

import { nextLink } from "@/components/list-section";

/** The way into /discover/categories, with any further browse rows beneath. */
export function CategoryBanner({ children }: { children?: React.ReactNode }) {
  return (
    <List strong inset>
      <ListItem
        link
        href="/discover/categories"
        linkComponent={nextLink}
        title="Browse by category"
        text="Genre, trope, theme or type"
        media={<LayoutGrid aria-hidden className="size-5" />}
      />
      {children}
    </List>
  );
}

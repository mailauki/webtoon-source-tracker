"use client";

import { Search } from "lucide-react";
import { Block } from "konsta/react";

import {
  useSearchFilters,
  useSearchQuery,
} from "./search-filters";

/**
 * What the page says before anything has been typed.
 *
 * A client component for one reason: whether it shows depends on the live
 * term, which is client state. Both result sections render nothing until there
 * is a term, so without this the page would open as a heading over blank
 * space.
 *
 * It names the switch's current side, because that side decides what the whole
 * page will answer with and it is the one thing here a user can get wrong
 * before typing — searching for a light novel with Webtoons selected returns
 * nothing, and the switch is easier to notice when the empty page has already
 * mentioned it.
 */
export function SearchPrompt() {
  const { query } = useSearchQuery();
  const { mediaKind } = useSearchFilters();

  if (query.trim() !== "") return null;

  return (
    <Block className="mx-auto flex min-h-[40vh] max-w-[360px] flex-col items-center justify-center gap-5 text-center">
      <div className="grid size-24 place-items-center rounded-full bg-secondary text-muted-foreground">
        <Search aria-hidden className="size-12" strokeWidth={1.6} />
      </div>
      <div className="grid gap-1.5">
        <p className="text-[22px] font-bold leading-7">Search for a title</p>
        <p className="text-[17px] leading-[22px] text-pretty text-muted-foreground">
          {mediaKind === "novels"
            ? "Looking through novels and light novels on MyAnimeList, and the ones already on your shelf."
            : "Looking through webtoons, manga and manhwa on MyAnimeList, and the ones already on your shelf."}
        </p>
      </div>
    </Block>
  );
}

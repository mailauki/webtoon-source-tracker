"use client";

import { BookText, Images } from "lucide-react";

import { Segmented, SegmentedButton, Toggle } from "konsta/react";

import { useSearchFilters } from "./search-filters";
import { MEDIA_KINDS, type MediaKind } from "@/lib/data/search";

/**
 * The two switches under the search field.
 *
 * They are deliberately unlike each other, because they are not the same kind
 * of control. The novels/webtoons switch decides which half of the catalog the
 * page is about — the primary "what am I looking at" question, the same one
 * the library's status chips answer, so it gets the same loud cyan→blue
 * treatment. The NSFW toggle only widens what the first one returns, so it
 * stays quiet, like the library's hiatus and owned toggles. Giving both the
 * primary treatment would leave nothing for the eye to land on first.
 */
export function SearchSwitches() {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <MediaKindSwitch />
      <NsfwToggle />
    </div>
  );
}

const KIND_OPTIONS: Record<
  MediaKind,
  { label: string; Icon: typeof Images }
> = {
  webtoons: { label: "Webtoons", Icon: Images },
  novels: { label: "Novels", Icon: BookText },
};

/**
 * Novels, or everything else.
 *
 * Two chips rather than one toggle button, because neither side is the absence
 * of the other: "Novels" is a place you go, not a filter you switch off, and a
 * single pressed/unpressed button would leave the unpressed state naming the
 * thing you are NOT looking at. Both sides are always visible and exactly one
 * is always selected — there is no "all", by design; see lib/data/search.ts.
 *
 * Clicking the selected chip does nothing, unlike the library's chips where a
 * second click clears the filter. There is nothing to clear to.
 */
function MediaKindSwitch() {
  const { mediaKind, setMediaKind, pending } = useSearchFilters();

  return (
    <Segmented strong rounded aria-label="Search for" className="max-w-xs">
      {MEDIA_KINDS.map((kind) => {
        const active = kind === mediaKind;
        const { label, Icon } = KIND_OPTIONS[kind];
        return (
          <SegmentedButton
            key={kind}
            type="button"
            onClick={() => setMediaKind(kind)}
            aria-pressed={active}
            active={active}
            disabled={pending}
          >
            <Icon aria-hidden className="mr-1 size-4" />
            {label}
          </SegmentedButton>
        );
      })}
    </Segmented>
  );
}

/**
 * Whether the catalog search may return adult titles.
 *
 * Off by default, and it only reaches MyAnimeList — the library half of this
 * page shows everything the user already tracks either way. That is the same
 * split getMangaList and searchManga already take: hiding a title someone put
 * on their own list would look like the app lost their data, while a discovery
 * search should start from the safe side.
 *
 * An iOS switch: "Include NSFW" names it in both positions, and the knob and
 * its colour carry the state.
 */
function NsfwToggle() {
  const { includeNsfw, setIncludeNsfw, pending, matureLocked } =
    useSearchFilters();

  // Gone entirely, not disabled, for an account that has not confirmed it is
  // 18 or over. A greyed-out control still advertises the thing it withholds
  // and invites "how do I turn this on"; an absent one leaves the row reading
  // as a search page that simply has one switch. Adult titles are not a
  // feature being withheld from this account — for now they are not part of
  // the app it has.
  //
  // Presentation only. The route ignores `nsfw=1` from an unconfirmed account
  // however the request was made, which is the check that actually holds.
  if (matureLocked) return null;

  return (
    // The label wraps the toggle's checkbox, which names it.
    <label className="flex items-center gap-3">
      <span className="text-[15px]">Include NSFW</span>
      <Toggle
        component="span"
        className="-my-1"
        checked={includeNsfw}
        disabled={pending}
        onChange={() => setIncludeNsfw(!includeNsfw)}
      />
    </label>
  );
}



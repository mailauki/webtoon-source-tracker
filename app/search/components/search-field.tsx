"use client";

import { useEffect, useId } from "react";
import { Searchbar } from "konsta/react";

import { useSearchQuery } from "./search-filters";

/**
 * The search page's field, in the header's sticky row.
 *
 * Always open, unlike the collapsing icon this replaced in the library header:
 * the field is the whole point of the page, so there is nothing for a closed
 * state to get out of the way of. It stays in the sticky row rather than in
 * the page body so the term is still editable after scrolling into the results
 * — the same reason the library's source chips stick.
 *
 * Focused on arrival because arriving here IS the request to search. It is deliberate
 * on a page whose only job is this field, and wrong on every other page, which
 * is why it lives here and not in the shared header. Konsta's Searchbar takes
 * no autoFocus or ref, so the input is reached by its id.
 *
 * A keystroke only sets state — no navigation, no `?q=`, no remount. That is
 * the regression this app has been bitten by: the field used to carry
 * `key={urlQuery}` while the query lived in the URL, and each debounced write
 * unmounted the focused input, which on iOS takes the keyboard down with it.
 */
export function SearchField() {
  const { query, setQuery } = useSearchQuery();
  const inputId = useId();
  const focusField = () => document.getElementById(inputId)?.focus();

  useEffect(focusField, [inputId]);

  return (
    <>
      <label htmlFor={inputId} className="sr-only">
        Search titles
      </label>
      <Searchbar
        inputId={inputId}
        value={query}
        placeholder="Search MyAnimeList and your library"
        onInput={(e) => setQuery(e.target.value)}
        // Escape clears rather than navigating away: the page is the search,
        // so there is nothing to back out to.
        onKeyDown={(e: React.KeyboardEvent) => {
          if (e.key === "Escape") setQuery("");
        }}
        clearButtonLabel="Clear search"
        // Keeps the keyboard up on a phone: clearing is not leaving.
        onClear={() => {
          setQuery("");
          focusField();
        }}
        disableButton
        disableButtonLabel="Cancel"
        onDisable={() => setQuery("")}
      />
    </>
  );
}

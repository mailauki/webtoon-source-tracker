"use client";

import { useActionState } from "react";
import { Download } from "lucide-react";

import {
  setEntrySourceUrl,
  type EntrySourceState,
} from "@/app/actions/entry-sources";
import { List, ListItem } from "konsta/react";

import { SubmitButton } from "@/components/auth/submit-button";
import { Section } from "@/components/list-section";
import type { LinkSuggestion } from "@/lib/data/anilist-links";

/**
 * AniList's reading links for the sources this entry already has but has no
 * URL for, each one a tap from becoming that source's link.
 *
 * Offered, never applied: the source list is hand-entered and a wrong link
 * AniList carries should not land there without the reader choosing it.
 */
export function AniListLinkImport({
  entryId,
  suggestions,
}: {
  entryId: number;
  suggestions: LinkSuggestion[];
}) {
  if (suggestions.length === 0) return null;

  return (
    <Section title="Links from AniList">
      <List strong inset dividers>
        {suggestions.map((s) => (
          <Suggestion key={s.attachedId} entryId={entryId} suggestion={s} />
        ))}
      </List>
    </Section>
  );
}

function Suggestion({
  entryId,
  suggestion,
}: {
  entryId: number;
  suggestion: LinkSuggestion;
}) {
  const [state, action] = useActionState<EntrySourceState, FormData>(
    setEntrySourceUrl,
    null,
  );

  return (
    <ListItem
      title={suggestion.sourceName}
      after={
        <form action={action}>
          <input type="hidden" name="entry_id" value={entryId} />
          <input type="hidden" name="url" value={suggestion.url} />
          <input type="hidden" name="id" value={suggestion.attachedId} />
          <SubmitButton className="h-8 shrink-0 rounded-pill px-3">
            <Download className="size-4" />
            Use link
          </SubmitButton>
        </form>
      }
      innerChildren={
        <div className="grid min-w-0 gap-1 text-sm">
          <a
            href={suggestion.url}
            target="_blank"
            rel="noreferrer noopener"
            className="block truncate text-muted-foreground underline-offset-4 hover:underline"
          >
            {suggestion.url}
          </a>
          {state?.error ? (
            <p role="alert" className="text-alert">
              {state.error}
            </p>
          ) : null}
        </div>
      }
    />
  );
}

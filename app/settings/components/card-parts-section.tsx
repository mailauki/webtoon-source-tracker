"use client";

import { useState, useTransition } from "react";
import { List, ListItem, Toggle } from "konsta/react";

import { saveLibraryPrefs } from "@/app/actions/library-prefs";
import { Section } from "@/components/list-section";
import type { CardPart } from "@/lib/data/card-parts";

const PARTS: { part: CardPart; label: string; detail: string }[] = [
  { part: "status", label: "Reading status", detail: "Reading, Completed, On hold and so on" },
  { part: "source", label: "Source", detail: "Where you read it, or “No source”" },
  { part: "progress", label: "Progress", detail: "The chapter count and its bar" },
  { part: "badges", label: "Badges", detail: "Hiatus, owned and adult" },
  { part: "read", label: "Read button", detail: "Opens the title at its main source" },
  {
    part: "actions",
    label: "Actions button",
    detail: "The ⋯ button. Right-click or long-press a card for the same actions",
  },
];

/**
 * A switch per label and button on a title card; on means shown.
 *
 * Each change saves the whole hidden list. Server Actions run one at a time in
 * the order they were called, so quick successive flips end on the last one
 * and the switches need no disabling in between.
 */
export function CardPartsSection({ initialHidden }: { initialHidden: CardPart[] }) {
  const [hidden, setHidden] = useState(initialHidden);
  const [, startTransition] = useTransition();

  function toggle(part: CardPart) {
    const next = hidden.includes(part)
      ? hidden.filter((p) => p !== part)
      : [...hidden, part];
    setHidden(next);
    startTransition(async () => {
      await saveLibraryPrefs({ hiddenCardParts: next });
    });
  }

  return (
    <Section
      title="Card labels and buttons"
      footer="Choose what shows on each title in your library, search and collections. A title’s own page always shows everything."
    >
      <List strong inset>
        {PARTS.map(({ part, label, detail }) => (
          <ListItem
            key={part}
            title={label}
            footer={detail}
            after={
              <Toggle
                aria-label={`Show ${label.toLowerCase()}`}
                checked={!hidden.includes(part)}
                onChange={() => toggle(part)}
              />
            }
          />
        ))}
      </List>
    </Section>
  );
}

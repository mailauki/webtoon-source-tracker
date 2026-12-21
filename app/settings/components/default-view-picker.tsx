"use client";

import { useState, useTransition } from "react";
import { Segmented, SegmentedButton } from "konsta/react";

import { saveLibraryPrefs } from "@/app/actions/library-prefs";
import { resolveLayout, type Layout } from "@/lib/data/library-prefs";

const OPTIONS = [
  { value: "grid", label: "Grid" },
  { value: "row", label: "List" },
] as const;

/**
 * The library's grid/list choice, on /settings.
 *
 * The same `layout` preference the library's own view switch writes, so a
 * pick in either shows in the other on the next visit.
 */
export default function DefaultViewPicker({ saved }: { saved: string | null }) {
  const [current, setCurrent] = useState<Layout>(resolveLayout(saved));
  const [pending, startTransition] = useTransition();

  function pick(layout: Layout) {
    if (layout === current) return;
    setCurrent(layout);
    startTransition(async () => {
      await saveLibraryPrefs({ layout });
    });
  }

  return (
    <div role="radiogroup" aria-label="Default view">
      <Segmented strong rounded className="w-xs">
        {OPTIONS.map(({ value, label }) => (
          <SegmentedButton
            key={value}
            role="radio"
            aria-checked={current === value}
            disabled={pending}
            onClick={() => pick(value)}
            active={current === value}
          >
            {label}
          </SegmentedButton>
        ))}
      </Segmented>
    </div>
  );
}

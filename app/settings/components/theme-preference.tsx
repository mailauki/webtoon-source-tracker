"use client";

import { Segmented, SegmentedButton } from "konsta/react";

import { useThemeChoice } from "@/components/use-theme-choice";

const OPTIONS = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
] as const;

/**
 * The theme section on /settings.
 *
 * The same choice as the header's theme button (see useThemeChoice): a pick
 * in either applies here at once, is saved to the account, and shows in the
 * other.
 */
export function ThemePreference({ saved }: { saved: string | null }) {
  const { current, pick, pending } = useThemeChoice({ saveToAccount: true, saved });

  return (
    <div role="radiogroup" aria-label="Theme">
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
            <span className="px-4">{label}</span>
          </SegmentedButton>
        ))}
      </Segmented>
    </div>
  );
}

"use client";

import { useThemeChoice } from "@/components/use-theme-choice";
import { cn } from "@/lib/utils";
import { Segmented, SegmentedButton } from "konsta/react";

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
		<>
    {/* <div
      role="radiogroup"
      aria-label="Theme"
      className="inline-flex shrink-0 gap-0.5 rounded-[10px] bg-secondary p-0.5"
    >
      {OPTIONS.map(({ value, label }) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={current === value}
          disabled={pending}
          onClick={() => pick(value)}
          className={cn(
            "min-h-10 rounded-lg px-3.5 text-[15px] leading-5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60",
            current === value
              ? "bg-card font-semibold shadow-[0_1px_3px_rgba(0,0,0,0.2)]"
              : "text-foreground",
          )}
        >
          {label}
        </button>
      ))}
    </div> */}
		<Segmented strong rounded aria-label="Theme">
			{OPTIONS.map(({ value, label }) => (
				<SegmentedButton
          key={value}
          aria-checked={current === value}
          disabled={pending}
          onClick={() => pick(value)}
          active={current === value}
					
          >
            <span className="px-4">{label}</span>
          </SegmentedButton>
			))}
        </Segmented>
		</>
  );
}

"use client";

import { useSyncExternalStore, useTransition } from "react";
import { Segmented, SegmentedButton } from "konsta/react";
import { toast } from "sonner";

import { saveAccent } from "@/app/actions/theme";
import { savingToAccount } from "@/components/theme-default";
import { ACCENTS, applyAccent, DEFAULT_ACCENT, isAccent } from "@/lib/accent";
import { cn } from "@/lib/utils";

// The accent on screen is data-accent on <html>, which ThemeDefault also sets
// when another device changes it; reading it from there keeps this control on
// whatever the page is actually showing.
function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-accent"],
  });
  return () => observer.disconnect();
}

function shown() {
  const value = document.documentElement.dataset.accent;
  return isAccent(value) ? value : DEFAULT_ACCENT;
}

/** The accent colour row in Settings: applies at once, and is saved to the account. */
export function AccentPicker({ saved }: { saved: string | null }) {
  const current = useSyncExternalStore(subscribe, shown, () =>
    isAccent(saved) ? saved : DEFAULT_ACCENT,
  );
  const [, startTransition] = useTransition();

  function pick(value: (typeof ACCENTS)[number]["value"]) {
    if (value === current) return;
    applyAccent(value);
    const release = savingToAccount("accent", value);
    startTransition(async () => {
      const { error } = await saveAccent(value);
      if (error) {
        release();
        toast.error(error);
      }
    });
  }

  return (
    <div role="radiogroup" aria-label="Accent color">
      <Segmented strong rounded className="w-xs">
        {ACCENTS.map(({ value, label, swatch }) => (
          <SegmentedButton
            key={value}
            role="radio"
            aria-checked={current === value}
            aria-label={label}
            active={current === value}
            onClick={() => pick(value)}
          >
            <span className={cn("block size-6 rounded-full", swatch)} />
          </SegmentedButton>
        ))}
      </Segmented>
    </div>
  );
}

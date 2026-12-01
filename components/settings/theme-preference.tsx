"use client";

import { useSyncExternalStore, useTransition } from "react";
import { useTheme } from "next-themes";
import { toast } from "sonner";

import { saveTheme } from "@/app/actions/theme";
import { ACCOUNT_THEME_KEY } from "@/components/theme-default";
import { cn } from "@/lib/utils";

const OPTIONS = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
] as const;

const noop = () => () => {};

/**
 * The theme section on /settings.
 *
 * Unlike the app-bar toggle, which only changes this device, a pick here is
 * also saved to the account and applied on every device that hasn't picked
 * its own there (see ThemeDefault).
 */
export function ThemePreference({ saved }: { saved: string | null }) {
  const { theme, setTheme } = useTheme();
  const [pending, startTransition] = useTransition();

  // next-themes only knows the theme in the browser; until then show the
  // account's choice so the server and client render the same thing.
  const mounted = useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
  const current = mounted ? theme : (saved ?? "system");

  function pick(value: string) {
    setTheme(value);
    // This device now follows the account again (see ThemeDefault).
    try {
      localStorage.setItem(ACCOUNT_THEME_KEY, value);
    } catch {}
    startTransition(async () => {
      const { error } = await saveTheme(value);
      if (error) toast.error(error);
    });
  }

  return (
    <div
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
    </div>
  );
}

"use client";

import { useSyncExternalStore, useTransition } from "react";
import { useTheme } from "next-themes";
import { toast } from "sonner";

import { saveTheme } from "@/app/actions/theme";
import { ACCOUNT_THEME_KEY, savingToAccount } from "@/components/theme-default";

const noop = () => () => {};

/**
 * The one theme choice, shared by the header button and the Settings control
 * so the two can never disagree.
 *
 * A pick applies at once on this device and, when `saveToAccount` is set, is
 * saved to the account and recorded as the account theme this device last
 * applied — which is what keeps ThemeDefault from undoing it on the next
 * page. Signed-out pages pass false: there is no account to save to, and the
 * save would only bounce to sign-in.
 *
 * `current` is the account's saved theme until next-themes has mounted, so
 * the server and client render the same thing.
 */
export function useThemeChoice({
  saveToAccount,
  saved = null,
}: {
  saveToAccount: boolean;
  saved?: string | null;
}) {
  const { theme, setTheme } = useTheme();
  const [pending, startTransition] = useTransition();
  const mounted = useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
  const current = mounted ? (theme ?? "system") : (saved ?? "system");

  function pick(value: string) {
    if (value === current) return;
    setTheme(value);
    if (!saveToAccount) return;

    try {
      localStorage.setItem(ACCOUNT_THEME_KEY, value);
    } catch {}
    const release = savingToAccount("theme", value);
    startTransition(async () => {
      const { error } = await saveTheme(value);
      if (error) {
        release();
        toast.error(error);
      }
    });
  }

  return { current, pick, pending };
}

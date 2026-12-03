"use client";

import { useEffect } from "react";
import { useTheme } from "next-themes";

import { createClient } from "@/lib/supabase/client";

/** Where this device records the account theme it last applied. */
export const ACCOUNT_THEME_KEY = "theme-account";

/**
 * Applies the theme saved in Settings, overriding the app's default — on page
 * load, and again whenever the account's theme changes on another device
 * (Supabase Realtime on the user's own profiles row), so it switches without a
 * refresh.
 *
 * A device follows the account unless a theme was picked here without saving
 * it — the header button on a signed-out page: next-themes stores the device's
 * theme under "theme", and this records what it last applied from the
 * account, so a stored theme that differs from that is left alone. Picks made
 * signed in go through useThemeChoice, which saves them and updates both; the
 * Realtime echo of this device's own pick then changes nothing.
 */
export function ThemeDefault({
  userId,
  theme,
}: {
  userId: string | null;
  theme: string | null;
}) {
  const { setTheme } = useTheme();

  useEffect(() => {
    function follow(next: string | null) {
      if (!next) return;
      try {
        const device = localStorage.getItem("theme");
        if (device === null || device === localStorage.getItem(ACCOUNT_THEME_KEY)) {
          setTheme(next);
          localStorage.setItem(ACCOUNT_THEME_KEY, next);
        }
      } catch {
        // Storage blocked: stay on the default rather than fail the page.
      }
    }

    follow(theme);
    if (!userId) return;

    // RLS (profiles_select_own) limits what Realtime sends to this user's row;
    // the filter just keeps the subscription to it.
    const supabase = createClient();
    const channel = supabase
      .channel(`profile-theme:${userId}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "profiles", filter: `id=eq.${userId}` },
        (payload) => follow((payload.new as { theme?: string | null }).theme ?? null),
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [userId, theme, setTheme]);

  return null;
}

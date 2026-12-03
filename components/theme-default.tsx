"use client";

import { useEffect, useEffectEvent } from "react";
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

  // An effect event, not a dependency: next-themes hands out a new setTheme
  // whenever the theme changes, so depending on it re-ran the effects below
  // on every pick — re-applying this page's server-rendered theme over the
  // pick just made, and reopening the Realtime channel each time.
  const follow = useEffectEvent((next: string | null) => {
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
  });

  useEffect(() => {
    follow(theme);
  }, [theme]);

  useEffect(() => {
    if (!userId) return;

    // RLS (profiles_select_own) limits what Realtime sends to this user's row;
    // the filter just keeps the subscription to it. setAuth() first: the
    // socket otherwise joins with the publishable key alone, as anon, and RLS
    // then drops every change without a word — so a theme picked on another
    // device never arrived.
    const supabase = createClient();
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let cancelled = false;
    void supabase.realtime.setAuth().then(() => {
      if (cancelled) return;
      channel = supabase
        .channel(`profile-theme:${userId}`)
        .on(
          "postgres_changes",
          { event: "UPDATE", schema: "public", table: "profiles", filter: `id=eq.${userId}` },
          (payload) => follow((payload.new as { theme?: string | null }).theme ?? null),
        )
        .subscribe();
    });

    return () => {
      cancelled = true;
      if (channel) void supabase.removeChannel(channel);
    };
  }, [userId]);

  return null;
}

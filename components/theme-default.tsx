"use client";

import { useEffect, useEffectEvent } from "react";
import { useTheme } from "next-themes";

import { applyAccent, DEFAULT_ACCENT, isAccent } from "@/lib/accent";
import { createClient } from "@/lib/supabase/client";

/** Where this device records the account theme it last applied. */
export const ACCOUNT_THEME_KEY = "theme-account";

type Field = "theme" | "accent";

/**
 * Values this tab has sent to the account and not yet seen come back.
 *
 * Realtime sends a device its own saves too, a moment later. Taken as news,
 * an echo of an earlier pick undid a newer one — pick dark then light, and
 * dark's echo turned the page dark again until light's arrived. Echoes come
 * back in the order the saves were made, so while a field has saves out, its
 * value in any update is skipped, and the oldest is crossed off when it
 * arrives. A save that fails is crossed off at once.
 */
const pending: Record<Field, string[]> = { theme: [], accent: [] };

/**
 * Records a save to the account. Returns the function that crosses it off
 * early: on failure, or if its echo never comes.
 */
export function savingToAccount(field: Field, value: string): () => void {
  pending[field].push(value);
  let done = false;
  const release = () => {
    if (done) return;
    done = true;
    const at = pending[field].indexOf(value);
    if (at !== -1) pending[field].splice(at, 1);
  };
  // ponytail: a fixed 10s wait for the echo; a save that lands later (held
  // offline, a slow socket) is then taken as news, which only re-applies it.
  setTimeout(release, 10_000);
  return release;
}

/** True when this field's value in an update is this tab's own save coming back. */
function isEcho(field: Field, value: unknown): boolean {
  const queue = pending[field];
  if (queue.length === 0) return false;
  if (queue[0] === value) queue.shift();
  return true;
}

/** Testing only: forget every save in flight. */
export function resetPendingSaves() {
  pending.theme.length = 0;
  pending.accent.length = 0;
}

/**
 * Applies the theme and accent saved in Settings, overriding the app's
 * defaults — on page load, and again whenever the account changes on another
 * device (Supabase Realtime on the user's own profiles row), so both switch
 * without a refresh.
 *
 * A device follows the account's theme unless one was picked here without
 * saving it — the header button on a signed-out page: next-themes stores the
 * device's theme under "theme", and this records what it last applied from
 * the account, so a stored theme that differs from that is left alone. The
 * accent is only ever picked signed in, so it always follows the account.
 */
export function ThemeDefault({
  userId,
  theme,
  accent,
}: {
  userId: string | null;
  theme: string | null;
  accent: string | null;
}) {
  const { setTheme } = useTheme();

  // Effect events, not dependencies: next-themes hands out a new setTheme
  // whenever the theme changes, so depending on it re-ran the effects below
  // on every pick — re-applying this page's server-rendered theme over the
  // pick just made, and reopening the Realtime channel each time.
  const followTheme = useEffectEvent((next: string | null) => {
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

  const followAccent = useEffectEvent((next: string | null) => {
    applyAccent(isAccent(next) ? next : DEFAULT_ACCENT);
  });

  // The page's own copy is skipped while a save is out too: rendered before
  // the save landed, it is older than what this device already shows.
  useEffect(() => {
    if (pending.theme.length === 0) followTheme(theme);
  }, [theme]);

  useEffect(() => {
    if (pending.accent.length === 0) followAccent(accent);
  }, [accent]);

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
          (payload) => {
            const row = payload.new as { theme?: string | null; accent?: string | null };
            if (!isEcho("theme", row.theme)) followTheme(row.theme ?? null);
            if (!isEcho("accent", row.accent)) followAccent(row.accent ?? null);
          },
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

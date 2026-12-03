"use server";

import { z } from "zod";

import { verifySession } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

const themeSchema = z.enum(["light", "dark", "system"]);

/**
 * Saves the theme picked in Settings to the account, so it is the default on
 * every device this user signs in on (see ThemeDefault in AppShell).
 */
export async function saveTheme(theme: string): Promise<{ error?: string }> {
  const { userId } = await verifySession();

  const parsed = themeSchema.safeParse(theme);
  if (!parsed.success) return { error: "Pick light, dark or system." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ theme: parsed.data })
    .eq("id", userId);

  return error ? { error: error.message } : {};
}

const accentSchema = z.enum(["blue", "purple", "pink", "red", "orange", "yellow", "green"]);

/** Saves the accent colour picked in Settings to the account, as saveTheme does the theme. */
export async function saveAccent(accent: string): Promise<{ error?: string }> {
  const { userId } = await verifySession();

  const parsed = accentSchema.safeParse(accent);
  if (!parsed.success) return { error: "Pick one of the colours shown." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ accent: parsed.data })
    .eq("id", userId);

  return error ? { error: error.message } : {};
}

"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { verifySession } from "@/lib/auth/dal";
import {
  removeEntryFor,
  type RemoveEntryState,
} from "@/lib/entries/remove-entry";
import { createClient } from "@/lib/supabase/server";

export type { RemoveEntryState };

/** The entry page's Remove section. The removal itself is in lib/entries/remove-entry.ts. */

const removeSchema = z.object({
  entryId: z.coerce.number().int().positive(),
  fromLibrary: z.coerce.boolean().default(false),
  fromMal: z.coerce.boolean().default(false),
  fromAniList: z.coerce.boolean().default(false),
});

export async function removeEntry(
  _prev: RemoveEntryState,
  formData: FormData,
): Promise<RemoveEntryState> {
  const { userId } = await verifySession();

  const parsed = removeSchema.safeParse({
    entryId: formData.get("entry_id"),
    // Unchecked boxes are absent from FormData entirely, so presence is the
    // value. Coercing the string "on" would be the same, but this does not
    // depend on the input's value attribute.
    fromLibrary: formData.get("from_library") !== null,
    fromMal: formData.get("from_mal") !== null,
    fromAniList: formData.get("from_anilist") !== null,
  });

  if (!parsed.success) {
    return { ok: false, error: "That title couldn't be removed." };
  }

  return removeEntryFor(await createClient(), userId, parsed.data);
}

/** Puts an archived title back on the shelf. */
export async function restoreEntry(
  _prev: RemoveEntryState,
  formData: FormData,
): Promise<RemoveEntryState> {
  const { userId } = await verifySession();

  const entryId = Number(formData.get("entry_id"));
  if (!Number.isInteger(entryId) || entryId <= 0) {
    return { ok: false, error: "That title couldn't be restored." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("user_entries")
    .update({ archived_at: null })
    .eq("id", entryId)
    .eq("user_id", userId);

  if (error) {
    return { ok: false, error: "That title couldn't be restored." };
  }

  revalidatePath("/library");
  revalidatePath("/settings");
  return { ok: true, message: "Title restored." };
}

/**
 * Stops progress travelling to one site, leaving the title on that list.
 *
 * The same flag the remove dialog sets after a remote delete, without the
 * delete: syncs and saves skip the site from then on, and the sync's removal
 * step stops reading the title's absence there as a deletion.
 *
 * ponytail: one-way for now. Turning MyAnimeList syncing back on for a title
 * the user has since deleted there would let the next sync hard-delete the
 * entry and its sources; a resume needs to re-add it remotely first.
 */
export async function stopSyncing(
  _prev: RemoveEntryState,
  formData: FormData,
): Promise<RemoveEntryState> {
  const { userId } = await verifySession();

  const entryId = Number(formData.get("entry_id"));
  const site = formData.get("site");
  if (!Number.isInteger(entryId) || entryId <= 0 || (site !== "mal" && site !== "anilist")) {
    return { ok: false, error: "Syncing couldn't be turned off." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("user_entries")
    .update(site === "mal" ? { sync_to_mal: false } : { sync_to_anilist: false })
    .eq("id", entryId)
    .eq("user_id", userId);

  if (error) return { ok: false, error: "Syncing couldn't be turned off." };

  revalidatePath("/library");
  revalidatePath(`/entry/${entryId}`);
  return {
    ok: true,
    message: `Stopped syncing with ${site === "mal" ? "MyAnimeList" : "AniList"}.`,
  };
}

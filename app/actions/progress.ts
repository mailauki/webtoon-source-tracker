"use server";

import { verifySession } from "@/lib/auth/dal";
import {
  patchSchema,
  pushAllPending,
  pushProgress,
  saveProgress,
  saveProgressLocal,
  type ProgressState,
} from "@/lib/progress/save-progress";
import { createClient } from "@/lib/supabase/server";

export type { ProgressState };

/**
 * The web's immediate progress save: library cards, their sheet and bulk
 * edit. Writes to the sites first. The save itself is in
 * lib/progress/save-progress.ts.
 */
export async function updateProgress(
  _prev: ProgressState,
  formData: FormData,
): Promise<ProgressState> {
  const { userId } = await verifySession();
  const parsed = parse(formData);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  return saveProgress(await createClient(), userId, parsed.data);
}

/**
 * Every web progress edit: saved to the library at once, then pushed to the
 * sites in the background (see saveProgressLocal).
 */
export async function saveProgressLocally(
  _prev: ProgressState,
  formData: FormData,
): Promise<ProgressState> {
  const { userId } = await verifySession();
  const parsed = parse(formData);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  return saveProgressLocal(await createClient(), userId, parsed.data);
}

/** Sends one title's unsynced progress to the sites now. */
export async function syncProgress(
  _prev: ProgressState,
  formData: FormData,
): Promise<ProgressState> {
  const { userId } = await verifySession();
  const entryId = Number(formData.get("entry_id"));
  if (!Number.isInteger(entryId) || entryId <= 0) {
    return { ok: false, error: "That title isn't in your library." };
  }

  return pushProgress(await createClient(), userId, entryId);
}

/** "Retry sync": every title whose background push has not gone through. */
export async function syncAllProgress(): Promise<ProgressState> {
  const { userId } = await verifySession();
  return pushAllPending(await createClient(), userId);
}

function parse(formData: FormData) {
  return patchSchema.safeParse({
    entryId: formData.get("entry_id"),
    numChaptersRead: formData.get("num_chapters_read") ?? "",
    listStatus: formData.get("list_status") || undefined,
    score: formData.get("score") ?? "",
    total: formData.get("total") ?? "",
    increment: formData.get("increment") ?? "",
  });
}

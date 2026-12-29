import { useSyncExternalStore } from "react";

import { saveProgressLocally, type ProgressState } from "@/app/actions/progress";

/**
 * Progress edits made offline, kept on this device until they can be saved.
 *
 * Next's useOffline holds a Server Action made offline and retries it on
 * reconnect, but only in memory: a reload or a closed tab while offline lost
 * the edit, though the banner had promised it would send. Edits made while
 * offline go here instead, in localStorage, and OutboxFlusher saves them in
 * order once the connection is back. Until then `overlay` lays them over the
 * rows on screen, so the shelf shows what the reader did.
 *
 * Only progress (chapters, status, score): the edits a reader makes on the
 * go. A +1 is stored as an increment, so it adds to whatever the library
 * holds by the time it is sent rather than to the stale copy it was made on.
 */

const KEY = "progress-outbox";

export type OutboxItem = {
  id: string;
  entryId: number;
  /** The form fields of the save, as saveProgressLocally reads them. */
  fields: Record<string, string>;
};

type Box = { userId: string | null; items: OutboxItem[] };

const EMPTY: OutboxItem[] = [];
let cache: Box | null = null;
const listeners = new Set<() => void>();

function read(): Box {
  if (cache) return cache;
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? "null") as Box | null;
    cache = parsed && Array.isArray(parsed.items) ? parsed : { userId: null, items: [] };
  } catch {
    cache = { userId: null, items: [] };
  }
  return cache;
}

function write(box: Box) {
  cache = box;
  try {
    localStorage.setItem(KEY, JSON.stringify(box));
  } catch {
    // Storage full or blocked: the edit still shows until the page closes.
  }
  for (const listener of listeners) listener();
}

/**
 * Ties the outbox to the signed-in reader, dropping one left by somebody
 * else (a sign-out, a different account on this device): their edits must
 * never be saved into this library.
 */
export function claimOutbox(userId: string) {
  const box = read();
  if (box.userId !== userId) write({ userId, items: [] });
}

export function enqueue(entryId: number, fields: Record<string, string>) {
  const box = read();
  write({
    ...box,
    items: [...box.items, { id: crypto.randomUUID(), entryId, fields }],
  });
}

export function outboxItems(): OutboxItem[] {
  return read().items;
}

function remove(id: string) {
  const box = read();
  write({ ...box, items: box.items.filter((item) => item.id !== id) });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Another tab changed it.
  const onStorage = (event: StorageEvent) => {
    if (event.key !== KEY) return;
    cache = null;
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** The queued edits, re-rendering as they are added and sent. */
export function useOutbox(): OutboxItem[] {
  return useSyncExternalStore(subscribe, outboxItems, () => EMPTY);
}

type Progress = { num_chapters_read: number; list_status: string; score: number };

/**
 * One save's fields applied to a row, as the server will apply them: an
 * increment adds to the count, a typed count replaces it, either is capped at
 * the last chapter, and reaching it marks the title completed unless the same
 * save set a status. See buildPatch in lib/progress/save-progress.ts.
 */
export function applyEdit<T extends Progress>(
  row: T,
  fields: Record<string, string>,
  total: number | null | undefined,
): T {
  const next = { ...row };
  const typed = fields.num_chapters_read;
  const step = Number(fields.increment);
  let chapters: number | null = null;
  if (typed !== undefined && typed !== "" && Number.isInteger(Number(typed))) {
    chapters = Math.max(0, Number(typed));
  } else if (Number.isInteger(step) && step !== 0) {
    chapters = Math.max(0, row.num_chapters_read + step);
    if (total && total > 0) chapters = Math.min(chapters, total);
  }
  if (chapters !== null) next.num_chapters_read = chapters;
  if (fields.list_status) next.list_status = fields.list_status;
  if (fields.score !== undefined && fields.score !== "") next.score = Number(fields.score);

  if (!fields.list_status && chapters !== null && total && total > 0 && chapters >= total) {
    next.list_status = "completed";
  }
  return next;
}

/** A row with this device's queued edits for it laid over, oldest first. */
export function overlay<T extends Progress & { id: number }>(
  row: T,
  items: OutboxItem[],
  total: number | null | undefined,
): T {
  return items.reduce(
    (current, item) => (item.entryId === row.id ? applyEdit(current, item.fields, total) : current),
    row,
  );
}

/** A FormData's fields, for the outbox and applyEdit. */
export function fieldsOf(formData: FormData): Record<string, string> {
  const fields: Record<string, string> = {};
  formData.forEach((value, key) => {
    if (key !== "entry_id" && typeof value === "string") fields[key] = value;
  });
  return fields;
}

/**
 * Every progress edit's way out: saved now when online, queued on this
 * device when not. The one entry point, so no surface can skip the outbox.
 */
export async function saveProgressEdit(
  formData: FormData,
  offline: boolean,
): Promise<ProgressState> {
  if (!offline) return saveProgressLocally(null, formData);
  enqueue(Number(formData.get("entry_id")), fieldsOf(formData));
  return { ok: true, message: "Saved on this device. It will sync when you reconnect." };
}

let flushing: Promise<number> | null = null;

/**
 * Saves the queued edits in order, removing each once the server has
 * answered. Stops at the first that cannot reach the server, leaving it and
 * the rest for the next try. Resolves to how many were sent.
 *
 * ponytail: at-least-once — a tab closed between a save and its removal
 * sends that edit again, which for an increment is one chapter too many.
 * Send an idempotency key with each save if that ever shows up.
 */
export function flushOutbox(): Promise<number> {
  flushing ??= (async () => {
    let sent = 0;
    for (const item of [...outboxItems()]) {
      const formData = new FormData();
      formData.set("entry_id", String(item.entryId));
      for (const [key, value] of Object.entries(item.fields)) formData.set(key, value);
      try {
        // A refusal (the title was removed meanwhile) will not change on a
        // retry, so it is dropped like a success.
        await saveProgressLocally(null, formData);
      } catch {
        break;
      }
      remove(item.id);
      sent++;
    }
    return sent;
  })().finally(() => {
    flushing = null;
  });
  return flushing;
}

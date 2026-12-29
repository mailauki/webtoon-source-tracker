"use client";

import {
  useActionState,
  useEffect,
  useId,
  useOptimistic,
  useState,
  useTransition,
} from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronsUpDown, Loader2, Minus, Plus, RefreshCw } from "lucide-react";

import { List, ListButton, ListItem, Segmented, SegmentedButton } from "konsta/react";

import { syncProgress, type ProgressState } from "@/app/actions/progress";
import { Section } from "@/components/list-section";
import type { EntryDetail } from "@/lib/data/entries";
import { syncTargets, type LinkedSites } from "@/lib/data/sync-targets";
import { countUnsynced } from "@/lib/sync/staleness";
import { useIsOffline } from "@/lib/hooks/use-is-offline";
import { useSettled } from "@/lib/hooks/use-settled";
import { applyEdit, fieldsOf, overlay, saveProgressEdit, useOutbox } from "@/lib/progress/outbox";
import { cn } from "@/lib/utils";
import { useEditMode } from "./edit-mode";

const STATUS_OPTIONS = [
  { value: "reading", label: "Reading" },
  { value: "completed", label: "Completed" },
  { value: "on_hold", label: "On hold" },
  { value: "dropped", label: "Dropped" },
  { value: "plan_to_read", label: "Plan to read" },
];

type Progress = {
  num_chapters_read: number;
  list_status: string;
  score: number;
};

export function ProgressEditor({
  entry,
  total: storedTotal = entry.media_titles.num_chapters,
  liveTotal,
  linked,
}: {
  entry: EntryDetail;
  /**
   * The chapter count to count up to until `liveTotal` settles: the stored
   * one, unless the caller already knows better.
   */
  total?: number | null;
  /**
   * The higher of MyAnimeList's and AniList's counts, streamed in by the
   * entry page. Read here rather than by re-rendering the editor behind
   * Suspense, which remounted it and threw away whatever was being typed.
   */
  liveTotal?: Promise<number | null>;
  /** Which sites are connected, so Sync names only the ones it can reach. */
  linked?: LinkedSites;
}) {
  const { editing } = useEditMode();
  // Where Sync sends the edits — see lib/data/sync-targets.ts.
  const { targets, nowhereToSave, label: remote } = syncTargets(entry, linked);
  const total = useSettled(liveTotal, storedTotal) ?? storedTotal;

  // What the library holds right now, with any edits made offline and not
  // saved yet laid over it. Every save re-renders the page with it.
  const saved: Progress = overlay(
    {
      id: entry.id,
      num_chapters_read: entry.num_chapters_read,
      list_status: entry.list_status,
      score: entry.score,
    },
    useOutbox(),
    total,
  );
  const offline = useIsOffline();

  // Every field moves the moment it is saved and stays moved until the
  // re-render carrying the saved row lands. If the save fails, React discards
  // the optimistic value and the saved one shows through again, so the UI
  // never claims a save that did not happen.
  const [shown, applyOptimistic] = useOptimistic(
    saved,
    (current: Progress, fields: Record<string, string>) => applyEdit(current, fields, total),
  );

  // What is being typed in the chapter box, or null when nothing is: the box
  // then follows the saved (or optimistic) count, so a +1 moves it at once.
  const [typed, setTyped] = useState<string | null>(null);

  const [state, action, isPending] = useActionState<ProgressState, FormData>(
    async (prev, formData) => {
      applyOptimistic(fieldsOf(formData));
      return saveProgressEdit(formData, offline);
    },
    null,
  );
  const [syncState, sync, syncing] = useActionState<ProgressState, FormData>(
    syncProgress,
    null,
  );
  const [, startTransition] = useTransition();
  const syncFormId = useId();

  /** Saves one field to the library. Each control saves as it changes. */
  function save(
    field: "num_chapters_read" | "list_status" | "score" | "increment",
    value: string,
  ) {
    const formData = new FormData();
    formData.set("entry_id", String(entry.id));
    formData.set(field, value);
    if (total) formData.set("total", String(total));
    startTransition(() => action(formData));
  }

  function saveChapters(next: number) {
    setTyped(null);
    if (!Number.isInteger(next) || next === shown.num_chapters_read) return;
    save(
      "num_chapters_read",
      String(Math.max(0, total && total > 0 ? Math.min(next, total) : next)),
    );
  }

  const optimisticChapters = shown.num_chapters_read;
  const atEnd = total !== null && total > 0 && optimisticChapters >= total;
  const locked = isPending || nowhereToSave;
  // A pending edit is pushed in the background just after it is saved, so a
  // fresh one is on its way; only one that has sat there (or a failed AniList
  // mirror) is stuck and offers a manual Sync.
  const stuck = targets.length > 0 && countUnsynced([entry]) > 0;
  const inFlight = targets.length > 0 && entry.pending_sync_at !== null && !stuck;
  const router = useRouter();
  // The push finishes after this render, so look again shortly for the row
  // it cleared.
  useEffect(() => {
    if (!inFlight) return;
    const timer = window.setTimeout(() => router.refresh(), 3_000);
    return () => window.clearTimeout(timer);
  }, [inFlight, entry.pending_sync_at, router]);
  const error =
    syncState?.ok === false ? syncState : state?.ok === false ? state : null;
  // Tinted, with the up/down chevron iOS puts on a picker, so edit mode reads
  // as editable at a glance rather than looking like the plain values.
  const selectClass =
    "min-w-0 appearance-none rounded-md bg-transparent py-1 pl-2 pr-6 text-right text-[17px] text-primary outline-none focus-visible:ring-2 focus-visible:ring-ring";
  const statusLabel =
    STATUS_OPTIONS.find((option) => option.value === shown.list_status)?.label ??
    shown.list_status;

  return (
    <Section
      title="Details"
      description={
        nowhereToSave
          ? "This title is only on AniList, and you've turned AniList syncing off for it — so there's nowhere to record progress."
          : targets.length > 0
            ? `Changes save to your library and sync to ${remote}.`
            : "Changes save to your library."
      }
      footer={
        <>
          {atEnd ? <p>Finishing the last chapter marks this completed.</p> : null}
          {error ? (
            <p role="alert" className="text-destructive">
              {error.error}
              {error.reconnect ? (
                <>
                  {" "}
                  <a href={error.reconnect} className="font-medium underline">
                    Reconnect
                  </a>
                </>
              ) : null}
            </p>
          ) : null}
          {targets.length > 0 && !nowhereToSave ? (
            <p className="flex items-center gap-1">
              {stuck ? (
                `Not synced to ${remote} yet.`
              ) : inFlight ? (
                `Syncing to ${remote}…`
              ) : (
                <>
                  <Check aria-hidden className="size-4" />
                  In sync with {remote}.
                </>
              )}
            </p>
          ) : null}
        </>
      }
    >
      {/* Outside the list, which can only hold rows; the Sync row joins it
          through `form`. */}
      <form id={syncFormId} action={sync} hidden>
        <input type="hidden" name="entry_id" value={entry.id} />
      </form>

      <List strong inset dividers>
        <ListItem
          title="Chapters read"
          after={
            <div className="flex items-center gap-3">
              {isPending ? (
                <Loader2 aria-hidden className="size-4 animate-spin text-muted-foreground" />
              ) : null}
              <span className="flex items-baseline gap-1 tabular-nums">
                {editing ? (
                  // Saves on Enter or on leaving the box; the buttons beside
                  // it save one chapter at a time.
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={total && total > 0 ? total : undefined}
                    value={typed ?? String(optimisticChapters)}
                    onChange={(e) => setTyped(e.target.value)}
                    onBlur={() => typed !== null && saveChapters(Number(typed))}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && typed !== null) saveChapters(Number(typed));
                    }}
                    disabled={nowhereToSave}
                    aria-label="Chapters read"
                    className="w-16 appearance-none rounded-md bg-black/5 px-2 py-0.5 text-right font-semibold dark:bg-white/10 text-foreground outline-none [-moz-appearance:textfield] focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                  />
                ) : (
                  <span className="font-semibold text-foreground">{optimisticChapters}</span>
                )}
                <span className="text-muted-foreground">
                  / {total && total > 0 ? total : "—"}
                </span>
              </span>
              {/* Segmented buttons rather than Konsta's Stepper: its +/- are
                  spans that can't be labelled, disabled or pressed from the
                  keyboard. Always here: a chapter at a time is the quick
                  action, not an edit. */}
              <Segmented raised rounded className="w-auto">
                <SegmentedButton
                  type="button"
                  aria-label="One chapter back"
                  disabled={locked || optimisticChapters <= 0}
                  // Relative, like the header's +1: see `increment`.
                  onClick={() => (setTyped(null), save("increment", "-1"))}
                  className="px-3"
                >
                  <Minus aria-hidden className="size-[18px]" />
                </SegmentedButton>
                <SegmentedButton
                  type="button"
                  aria-label="One chapter forward"
                  disabled={locked || atEnd}
                  onClick={() => (setTyped(null), save("increment", "1"))}
                  className="px-3"
                >
                  <Plus aria-hidden className="size-[18px]" />
                </SegmentedButton>
              </Segmented>
              <span aria-live="polite" className="sr-only">
                {optimisticChapters} of {total && total > 0 ? total : "unknown"} chapters
              </span>
            </div>
          }
        />
        {editing ? (
          <>
            {/* `label` makes each row a <label>, which names its select. */}
            <ListItem
              label
              title="Status"
              after={
                <Picker>
                  <select
                    value={shown.list_status}
                    onChange={(e) => save("list_status", e.target.value)}
                    disabled={locked}
                    className={selectClass}
                  >
                    {STATUS_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </Picker>
              }
            />
            <ListItem
              label
              title="Score"
              after={
                <Picker>
                  <select
                    value={shown.score}
                    onChange={(e) => save("score", e.target.value)}
                    disabled={locked}
                    className={selectClass}
                  >
                    <option value={0}>Not scored</option>
                    {Array.from({ length: 10 }, (_, i) => 10 - i).map((n) => (
                      <option key={n} value={n}>
                        ★ {n}
                      </option>
                    ))}
                  </select>
                </Picker>
              }
            />
          </>
        ) : (
          <>
            <ListItem title="Status" after={statusLabel} />
            <ListItem
              title="Score"
              after={shown.score > 0 ? `★ ${shown.score}` : "Not scored"}
            />
          </>
        )}
        {stuck ? (
          <ListButton
            type="submit"
            linkProps={{ form: syncFormId, disabled: syncing || isPending }}
            className={cn((syncing || isPending) && "pointer-events-none opacity-40")}
          >
            {syncing ? (
              <Loader2 aria-hidden className="me-2 size-4 animate-spin" />
            ) : (
              <RefreshCw aria-hidden className="me-2 size-4" />
            )}
            {syncing ? "Syncing…" : `Sync to ${remote}`}
          </ListButton>
        ) : null}
      </List>
    </Section>
  );
}

/** A select with the picker chevron laid over its right edge. */
function Picker({ children }: { children: React.ReactNode }) {
  return (
    <span className="relative inline-flex items-center">
      {children}
      <ChevronsUpDown
        aria-hidden
        className="pointer-events-none absolute right-1 size-4 text-primary"
      />
    </span>
  );
}


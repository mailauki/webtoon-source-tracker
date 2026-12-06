"use client";

import { useState, useTransition } from "react";
import { Pencil } from "lucide-react";
import { toast } from "sonner";

import { bulkEdit, type BulkOp } from "@/app/actions/bulk-edit";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  actionRowClass,
  Group,
  rowClass,
} from "@/components/grouped-list";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { STATUS_LABELS, statusLabel } from "@/lib/data/entry-labels";
import type { CollectionTarget } from "@/lib/data/collection-items";
import {
  bulkOptions,
  SOURCE_FLAGS,
  type BulkOptions,
  type PickFacts,
  type SourceFlag,
} from "@/lib/data/bulk-options";
import type { Source } from "@/lib/data/rank-sources";
import { Button as KonstaButton, Glass } from "konsta/react";

type Selected = Set<number> | null;

/** Starts and ends select mode. */
export function SelectToggle({
  selected,
  setSelected,
}: {
  selected: Selected;
  setSelected: (value: Selected) => void;
}) {
  return (
    <Glass className="rounded-full">
      <KonstaButton
        rounded
        clear
        className="h-10 px-4 text-foreground"
        type="button"
        aria-pressed={!!selected}
        onClick={() => setSelected(selected ? null : new Set())}
      >
        Select
      </KonstaButton>
    </Glass>
  );
}

function describe(
  op: BulkOp,
  sources: Source[],
  collections: CollectionTarget[],
): string {
  switch (op.kind) {
    case "status":
      return `marked ${statusLabel(op.status)}`;
    case "score":
      return op.score ? `scored ${op.score}` : "unscored";
    case "source":
      return `given ${sources.find((s) => s.id === op.sourceId)?.name ?? "the source"}`;
    case "removeSource":
      return `stripped of ${sources.find((s) => s.id === op.sourceId)?.name ?? "the source"}`;
    case "sourceFlags": {
      const name = sources.find((s) => s.id === op.sourceId)?.name ?? "the source";
      const set = Object.entries(op.flags).map(
        ([k, on]) => `${on ? "" : "not "}${FLAG_LABELS[k as Flag].toLowerCase()}`,
      );
      return `updated: ${name} ${set.join(", ")}`;
    }
    case "collection":
      return `added to ${collections.find((c) => c.id === op.collectionId)?.name ?? "the collection"}`;
    case "remove": {
      const where = [
        op.fromLibrary && "your library",
        op.fromMal && "MyAnimeList",
        op.fromAniList && "AniList",
      ].filter(Boolean);
      return `removed from ${where.join(" and ")}`;
    }
    case "restore":
      return "put back";
  }
}

/**
 * Select mode's actions, pinned to the bottom of the viewport. Shared by the
 * library and the category pages.
 *
 * `selectable` is the entry ids the page currently shows: a title picked and
 * then filtered away is not something the user can see they are about to
 * change, so only picks still on screen are acted on. On a partial failure
 * the picks narrow to what did not apply, so trying again is one tap.
 */
export function SelectionBar({
  selectable,
  selected,
  setSelected,
  sources,
  collections = [],
  facts,
}: {
  selectable: number[];
  selected: Set<number>;
  setSelected: (value: Selected) => void;
  sources: Source[];
  collections?: CollectionTarget[];
  /** What is known about each selectable title, to narrow the edits offered. */
  facts?: Map<number, PickFacts>;
}) {
  const [pending, startTransition] = useTransition();
  const [editing, setEditing] = useState(false);
  const [removing, setRemoving] = useState(false);
  const ids = selectable.filter((id) => selected.has(id));
  const all = ids.length === selectable.length;

  function run(op: BulkOp, targets = ids) {
    startTransition(async () => {
      const { applied, failed, skipped } = await bulkEdit(targets, op);
      const what = describe(op, sources, collections);

      if (failed.length === 0) {
        const n = `${applied.length} ${applied.length === 1 ? "title" : "titles"}`;
        toast.success(
          `${n} ${what}.`,
          // Taking titles out of the library only archives them, so that
          // half can be undone in one tap. A remote delete cannot.
          op.kind === "remove" && op.fromLibrary
            ? {
                action: {
                  label: "Undo",
                  onClick: () => run({ kind: "restore" }, applied),
                },
              }
            : undefined,
        );
        // Kept picked, so a second edit can follow on the same set. Removed
        // titles drop out of `selectable` on their own.
        return;
      }
      toast.error(`${applied.length} of ${targets.length} ${what}.`, {
        description: failed[0].error,
      });
      setSelected(new Set([...failed.map((f) => f.entryId), ...skipped]));
    });
  }

  return (
    <div
      role="toolbar"
      aria-label="Selected titles"
      className="sticky bottom-4 z-30 mx-auto flex w-fit max-w-full flex-wrap items-center gap-2 rounded-full border border-border bg-background/90 px-3 py-2 shadow-lg backdrop-blur"
    >
      <span className="px-1 text-sm tabular-nums" aria-live="polite">
        {ids.length} selected
      </span>
      <Button
        variant="ghost"
        size="sm"
        className="rounded-full"
        onClick={() => setSelected(new Set(all ? [] : selectable))}
      >
        {all ? "None" : "All"}
      </Button>

      <Button
        size="sm"
        className="rounded-full"
        disabled={pending || ids.length === 0}
        onClick={() => setEditing(true)}
      >
        <Pencil data-icon="inline-start" />
        {pending ? "Saving…" : "Edit"}
      </Button>

      <EditSheet
        count={ids.length}
        open={editing}
        onOpenChange={setEditing}
        options={bulkOptions(
          ids.map((id) => facts?.get(id)),
          Object.keys(STATUS_LABELS),
          sources,
          collections,
        )}
        onApply={(op) => {
          setEditing(false);
          run(op);
        }}
        onRemove={() => {
          // Replaces the sheet rather than stacking a second modal on it.
          setEditing(false);
          setRemoving(true);
        }}
      />

      {/* Keyed on `removing` so each opening starts from the safe defaults
          rather than whatever the last batch ticked. */}
      <RemoveDialog
        key={String(removing)}
        count={ids.length}
        open={removing}
        onOpenChange={setRemoving}
        onConfirm={(targets) => run({ kind: "remove", ...targets })}
      />

      <Button
        variant="outline"
        size="sm"
        className="rounded-full"
        disabled={pending}
        onClick={() => setSelected(null)}
      >
        Done
      </Button>
    </div>
  );
}

type Flag = SourceFlag;

const FLAG_LABELS: Record<Flag, string> = {
  isPrimary: "Primary",
  isOfficial: "Official",
  isPaid: "Paid",
  isHiatus: "On hiatus",
  isOwned: "Owned",
};

const selectClass =
  "min-w-0 appearance-none bg-transparent text-right text-[17px] text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring";

/**
 * Every edit the entry page offers that makes sense for many titles at once,
 * as a bottom sheet — the same shape as the card's quick-action sheet.
 *
 * Each row is a native select that applies the moment a value is picked:
 * one edit per opening, so the toast names exactly what happened. Chapters
 * read, tags and cover are per-title and stay on the entry page.
 */
function EditSheet({
  count,
  open,
  onOpenChange,
  options,
  onApply,
  onRemove,
}: {
  count: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  options: BulkOptions;
  onApply: (op: BulkOp) => void;
  onRemove: () => void;
}) {
  type Status = Extract<BulkOp, { kind: "status" }>["status"];
  const all: {
    label: string;
    options: { value: string; label: string }[];
    apply: (value: string) => BulkOp;
  }[] = [
    {
      label: "Status",
      options: options.statuses.map((value) => ({ value, label: statusLabel(value) })),
      apply: (v) => ({ kind: "status", status: v as Status }),
    },
    {
      label: "Score",
      options: options.scores.map((n) => ({
        value: String(n),
        label: n ? `★ ${n}` : "Not scored",
      })),
      apply: (v) => ({ kind: "score", score: Number(v) }),
    },
    {
      label: "Add source",
      options: options.addSources.map((s) => ({ value: String(s.id), label: s.name })),
      apply: (v) => ({ kind: "source", sourceId: Number(v) }),
    },
    {
      label: "Remove source",
      options: options.heldSources.map((s) => ({ value: String(s.id), label: s.name })),
      apply: (v) => ({ kind: "removeSource", sourceId: Number(v) }),
    },
    {
      label: "Add to collection",
      options: options.collections.map((c) => ({ value: String(c.id), label: c.name })),
      apply: (v) => ({ kind: "collection", collectionId: Number(v) }),
    },
  ];
  const rows = all.filter((row) => row.options.length > 0);

  // Editing a source is two steps: which source, then which flags. Reset
  // whenever the sheet closes, so it always opens on the first step.
  const [source, setSource] = useState<Source | null>(null);
  const [flags, setFlags] = useState<Partial<Record<Flag, boolean>>>({});
  const choices = source ? options.flagChoices(source.id) : null;
  function close(next: boolean) {
    if (!next) {
      setSource(null);
      setFlags({});
    }
    onOpenChange(next);
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent
        // Pinned to the bottom edge and sliding in — see EntryCardSheet.
        className="top-auto bottom-0 left-0 max-w-none translate-x-0 translate-y-0 gap-3 rounded-b-none bg-muted p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:max-w-none data-open:zoom-in-100 data-closed:zoom-out-100 data-open:slide-in-from-bottom-full data-closed:slide-out-to-bottom-full"
        showCloseButton={false}
      >
        <DialogTitle className="text-center text-sm font-semibold">
          {source
            ? `Edit ${source.name}`
            : `Edit ${count} ${count === 1 ? "title" : "titles"}`}
        </DialogTitle>

        {source ? (
          <>
        <p className="px-1 text-center text-[13px] text-muted-foreground">
          {source?.name} on every selected title that has it. Titles without it
          are skipped.
        </p>
        <Group>
          {SOURCE_FLAGS.filter(
            (flag) => choices?.[flag].yes || choices?.[flag].no,
          ).map((flag) => (
            <label key={flag} className={rowClass}>
              <span className="flex-1 font-semibold">{FLAG_LABELS[flag]}</span>
              <select
                value={flag in flags ? String(flags[flag]) : ""}
                onChange={(e) => {
                  const next = { ...flags };
                  if (e.target.value === "") delete next[flag];
                  else next[flag] = e.target.value === "true";
                  setFlags(next);
                }}
                className={selectClass}
              >
                <option value="">Leave as is</option>
                {choices?.[flag].yes ? <option value="true">Yes</option> : null}
                {choices?.[flag].no ? <option value="false">No</option> : null}
              </select>
            </label>
          ))}
        </Group>
        <Group>
          <button
            type="button"
            disabled={Object.keys(flags).length === 0}
            className={cn(actionRowClass(), "justify-center font-semibold")}
            onClick={() => {
              if (!source) return;
              onApply({ kind: "sourceFlags", sourceId: source.id, flags });
              close(false);
            }}
          >
            Apply
          </button>
        </Group>
        <Group>
          <button
            type="button"
            className={cn(actionRowClass(), "justify-center")}
            onClick={() => {
              setSource(null);
              setFlags({});
            }}
          >
            Back
          </button>
        </Group>
          </>
        ) : (
          <>
        <Group>
          {rows.map((row) => (
            <label key={row.label} className={rowClass}>
              <span className="flex-1 font-semibold">{row.label}</span>
              <select
                value=""
                onChange={(e) => e.target.value && onApply(row.apply(e.target.value))}
                className={selectClass}
              >
                <option value="">Choose…</option>
                {row.options.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
          ))}
          {options.heldSources.length ? (
            <label className={rowClass}>
              <span className="flex-1 font-semibold">Edit source</span>
              <select
                value=""
                onChange={(e) =>
                  setSource(
                    options.heldSources.find((s) => String(s.id) === e.target.value) ??
                      null,
                  )
                }
                className={selectClass}
              >
                <option value="">Choose…</option>
                {options.heldSources.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
        </Group>

        <Group>
          <button type="button" className={actionRowClass(true)} onClick={onRemove}>
            Remove…
          </button>
        </Group>

        <Group>
          <button
            type="button"
            className={cn(actionRowClass(), "justify-center font-semibold")}
            onClick={() => close(false)}
          >
            Cancel
          </button>
        </Group>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

/**
 * The per-title remove dialog's three choices, for a batch. Same defaults:
 * only the reversible one starts ticked.
 *
 * Unlike the per-title dialog, both sites are always offered — a batch mixes
 * titles on either, both or neither — and a title is skipped for any site it
 * is not on.
 */
function RemoveDialog({
  count,
  open,
  onOpenChange,
  onConfirm,
}: {
  count: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (targets: {
    fromLibrary: boolean;
    fromMal: boolean;
    fromAniList: boolean;
  }) => void;
}) {
  const [targets, setTargets] = useState({
    fromLibrary: true,
    fromMal: false,
    fromAniList: false,
  });
  const none = !Object.values(targets).some(Boolean);
  const noun = `${count} ${count === 1 ? "title" : "titles"}`;

  const options = [
    {
      key: "fromLibrary",
      label: "From my library",
      hint: "Hides them here. Sources are kept and they can be restored.",
    },
    {
      key: "fromMal",
      label: "From MyAnimeList",
      hint: "Deletes them from your MyAnimeList list. Can’t be undone.",
    },
    {
      key: "fromAniList",
      label: "From AniList",
      hint: "Deletes them from your AniList list. Can’t be undone.",
    },
  ] as const;

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Remove {noun}?</AlertDialogTitle>
          <AlertDialogDescription>
            Choose where to remove them from. Taking them out of your library
            keeps the sources you saved and can be undone; removing them from a
            site cannot. Titles that aren&rsquo;t on a site are skipped for it.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="grid gap-3">
          {options.map((o) => (
            <label key={o.key} className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                checked={targets[o.key]}
                onChange={(e) =>
                  setTargets({ ...targets, [o.key]: e.target.checked })
                }
                className={`mt-0.5 size-4 ${
                  o.key === "fromLibrary" ? "accent-brand" : "accent-alert"
                }`}
              />
              <span>
                {o.label}
                <span className="block text-xs text-muted-foreground">
                  {o.hint}
                </span>
              </span>
            </label>
          ))}
        </div>

        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <Button
            disabled={none}
            className="rounded-pill bg-alert font-bold text-white hover:bg-alert/90"
            onClick={() => {
              onOpenChange(false);
              onConfirm(targets);
            }}
          >
            Remove {noun}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

"use client";

import { startTransition, useActionState, useState } from "react";
import NextLink from "next/link";
import {
  Actions,
  ActionsButton,
  ActionsGroup,
  ActionsLabel,
  BlockFooter,
  Button,
  List,
  ListButton,
  ListInput,
  ListItem,
} from "konsta/react";
import { Loader2, Plus, X } from "lucide-react";

import {
  createCustomSource,
  deleteCustomSource,
  renameCustomSource,
  type CustomSourceState,
} from "@/app/actions/custom-sources";
import type { Source } from "@/lib/data/sources";

export function CustomSources({
  sources,
  mainTitleCount = 0,
  counts = {},
}: {
  /** The user's own sources, which can be renamed and deleted. */
  sources: Source[];
  /** Library titles across the shared catalog, which has a page of its own. */
  mainTitleCount?: number;
  /** Source id → titles in the library using it. */
  counts?: Record<number, number>;
}) {
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [state, action] = useActionState<CustomSourceState, FormData>(
    async (prev, formData) => {
      const result = await createCustomSource(prev, formData);
      if (result?.message) setAdding(false);
      return result;
    },
    null,
  );
  const [deleteState, deleteAction] = useActionState(deleteCustomSource, null);
  // The source whose action sheet is open.
  const [acting, setActing] = useState<Source | null>(null);
  const close = () => setActing(null);

  return (
    <>
      <List strong inset dividers>
        <ListItem
          link
          href="/settings/sources"
          linkComponent={NextLink as unknown as "a"}
          title="Main sources"
          after={mainTitleCount}
        />

        {sources.length === 0 && !adding ? (
          <ListItem
            title={
              <span className="text-[15px] text-muted-foreground">
                No custom sources yet. Add one for a site that isn&apos;t in the
                catalog — it stays private to you.
              </span>
            }
          />
        ) : null}

        {/* Each row reads like the Main sources link — name, count, chevron
            — and opens the action sheet below. A <button>, not an <a>: it
            goes nowhere, and a link with no href isn't focusable. */}
        {sources.map((source) =>
          editingId === source.id ? (
            <li key={source.id}>
              <RenameForm source={source} onDone={() => setEditingId(null)} />
            </li>
          ) : (
            <ListItem
              key={source.id}
              link
              linkComponent="button"
              linkProps={{ type: "button", "aria-haspopup": "dialog" }}
              contentClassName="w-full text-start"
              onClick={() => setActing(source)}
              title={source.name}
              after={counts[source.id] ?? 0}
            />
          ),
        )}

        {adding ? null : (
          <ListButton onClick={() => setAdding(true)}>
            <Plus aria-hidden className="mr-1 size-5" />
            Add custom source
          </ListButton>
        )}

      </List>

      {deleteState?.error ? (
        <BlockFooter inset>
          <span role="alert" className="text-destructive">{deleteState.error}</span>
        </BlockFooter>
      ) : null}

      {/* Rename / Delete for the tapped source. Delete needs no second
          confirmation: choosing the red button in this sheet is that step. */}
      <Actions
        opened={acting !== null}
        onBackdropClick={close}
        inert={acting === null}
        role="dialog"
        aria-modal
        aria-label={acting ? `Actions for ${acting.name}` : undefined}
      >
        <ActionsGroup>
          <ActionsLabel>
            {acting?.name}
            {acting?.base_url ? (
              <span className="block text-xs">{acting.base_url}</span>
            ) : null}
          </ActionsLabel>
          <ActionsButton
            onClick={() => {
              if (acting) setEditingId(acting.id);
              close();
            }}
          >
            Rename
          </ActionsButton>
          <ActionsButton
            colors={{ textIos: "text-destructive" }}
            onClick={() => {
              if (!acting) return;
              const formData = new FormData();
              formData.set("id", String(acting.id));
              startTransition(() => deleteAction(formData));
              close();
            }}
          >
            Delete
          </ActionsButton>
        </ActionsGroup>
        <ActionsGroup>
          <ActionsButton bold onClick={close}>
            Cancel
          </ActionsButton>
        </ActionsGroup>
      </Actions>

      {adding ? (
        <form action={action}>
          <List strong inset dividers>
            <ListInput
              label={<label htmlFor="new-source-name">Name</label>}
              inputId="new-source-name"
              name="name"
              placeholder="e.g. Asura Scans"
              required
            />
            <ListInput
              label={<label htmlFor="new-source-url">Site (optional)</label>}
              inputId="new-source-url"
              name="base_url"
              type="url"
              placeholder="https://…"
              error={state?.error}
            />
            <ListButton type="submit">Add source</ListButton>
            <ListButton onClick={() => setAdding(false)}>Cancel</ListButton>
          </List>
        </form>
      ) : null}

    </>
  );
}

function RenameForm({
  source,
  onDone,
}: {
  source: Source;
  onDone: () => void;
}) {
  const [state, action, pending] = useActionState<CustomSourceState, FormData>(
    async (prev, formData) => {
      const result = await renameCustomSource(prev, formData);
      if (result?.message) onDone();
      return result;
    },
    null,
  );
  const inputId = `rename-source-${source.id}`;

  // A bare field in the row, as a Konsta list input draws one, with the
  // row's Save and Cancel trailing it.
  return (
    <form action={action} className="grid gap-1 px-4 py-2">
      <input type="hidden" name="id" value={source.id} />
      <div className="flex items-center gap-2">
        <label htmlFor={inputId} className="sr-only">
          Name
        </label>
        <input
          id={inputId}
          name="name"
          defaultValue={source.name}
          required
          autoFocus
          className="min-w-0 flex-1 bg-transparent py-2 text-[17px] outline-none"
        />
        <Button type="submit" tonal inline small rounded disabled={pending} className="gap-1">
          {pending ? <Loader2 aria-hidden className="size-4 animate-spin" /> : null}
          Save
        </Button>
        <Button type="button" clear inline rounded onClick={onDone} aria-label="Cancel">
          <X className="size-4" />
        </Button>
      </div>
      {state?.error ? (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      ) : null}
    </form>
  );
}

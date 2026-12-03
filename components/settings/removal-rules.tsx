"use client";

import { useActionState, useState } from "react";
import {
  BlockFooter,
  BlockTitle,
  Checkbox,
  List,
  ListButton,
  ListInput,
  ListItem,
  Sheet,
} from "konsta/react";
import { Plus, Trash2 } from "lucide-react";

import {
  createRemovalRule,
  deleteRemovalRule,
  type RemovalRuleState,
} from "@/app/actions/removal-rules";
import { Button } from "@/components/ui/button";
import { STATUS_LABELS } from "@/lib/data/entry-labels";
import { textButtonClass } from "@/components/grouped-list";

type Rule = {
  id: number;
  kind: string;
  value: string;
  from_library: boolean;
  from_mal: boolean;
  from_anilist: boolean;
};
type Option = { id: number; name: string };

const KINDS = [
  { value: "status", label: "Status" },
  { value: "source", label: "Source" },
  { value: "genre", label: "Genre" },
  { value: "mature", label: "Adult titles" },
] as const;
type Kind = (typeof KINDS)[number]["value"];

/**
 * Standing rules that remove every title with a status, source or genre —
 * now and whenever another title comes to match. See
 * lib/entries/removal-rules.ts for when they run.
 */
export function RemovalRules({
  rules,
  sources,
  genres,
  canSeeNsfw,
}: {
  rules: Rule[];
  sources: Option[];
  genres: Option[];
  /** Adult titles are only offered to an account confirmed 18 or over. */
  canSeeNsfw: boolean;
}) {
  const [kind, setKind] = useState<Kind>("status");
  const kinds = KINDS.filter((k) => k.value !== "mature" || canSeeNsfw);
  const [remote, setRemote] = useState({ mal: false, anilist: false });
  const [fromLibrary, setFromLibrary] = useState(true);
  const [adding, setAdding] = useState(false);
  const [state, action, pending] = useActionState<RemovalRuleState, FormData>(
    async (prev, formData) => {
      const result = await createRemovalRule(prev, formData);
      // Saved: close the sheet and start the next rule from the defaults.
      if (result?.message) {
        setAdding(false);
        setKind("status");
        setFromLibrary(true);
        setRemote({ mal: false, anilist: false });
      }
      return result;
    },
    null,
  );
  const [deleteState, deleteAction] = useActionState(deleteRemovalRule, null);

  const options: { value: string; label: string }[] =
    kind === "status"
      ? Object.entries(STATUS_LABELS).map(([value, label]) => ({
          value,
          label,
        }))
      : kind === "mature"
        ? []
        : (kind === "source" ? sources : genres).map((o) => ({
            value: String(o.id),
            label: o.name,
          }));

  function describe(rule: Rule) {
    const where = [
      rule.from_library && "library",
      rule.from_mal && "MyAnimeList",
      rule.from_anilist && "AniList",
    ].filter(Boolean);
    if (rule.kind === "mature") {
      return { title: "Adult titles", where: `From ${where.join(", ")}` };
    }
    const kindLabel =
      KINDS.find((k) => k.value === rule.kind)?.label ?? rule.kind;
    const value =
      rule.kind === "status"
        ? (STATUS_LABELS[rule.value] ?? rule.value)
        : ((rule.kind === "source" ? sources : genres).find(
            (o) => String(o.id) === rule.value,
          )?.name ?? "Unknown");
    return {
      title: `${kindLabel}: ${value}`,
      where: `From ${where.join(", ")}`,
    };
  }

  const deletes = [
    remote.mal && "MyAnimeList",
    remote.anilist && "AniList",
  ].filter(Boolean);

  return (
    <>
      {/* One delete form; each rule's trash button submits its id into it. */}
      <form id="delete-rule" className="k-block" action={deleteAction} hidden />
      <List strong inset dividers>
        {rules.length ? (
          rules.map((rule) => {
            const { title, where } = describe(rule);
            return (
              <ListItem
                key={rule.id}
                title={title}
                footer={where}
                after={
                  <Button
                    type="submit"
                    form="delete-rule"
                    name="id"
                    value={rule.id}
                    variant="ghost"
                    size="icon"
                    aria-label={`Delete rule ${title}`}
                  >
                    <Trash2 />
                  </Button>
                }
              />
            );
          })
        ) : (
          <ListItem
            title={<span className="text-muted-foreground">No rules yet.</span>}
          />
        )}
        <ListButton onClick={() => setAdding(true)}>
          <Plus aria-hidden className="mr-1 size-5" />
          Add new rule
        </ListButton>
      </List>
      {deleteState?.error || state?.message ? (
        <BlockFooter inset>
          {deleteState?.error ? (
            <span role="alert" className="text-destructive">
              {deleteState.error}
            </span>
          ) : (
            <span aria-live="polite">{state?.message}</span>
          )}
        </BlockFooter>
      ) : null}

      {/* The new-rule form, in a modal sheet. `inert` while closed: the sheet
          stays mounted (off-screen) so it can slide, and its fields must not
          be reachable by Tab until it is open. */}
      <Sheet
        opened={adding}
        onBackdropClick={() => setAdding(false)}
        inert={!adding}
        role="dialog"
        aria-modal
        aria-labelledby="new-rule-title"
        className="w-full md:left-1/2 md:max-w-lg md:-translate-x-1/2"
      >
        <div className="max-h-[85vh] overflow-y-auto pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div className="flex items-center justify-between px-4 pt-4">
            <button
              type="button"
              className={textButtonClass}
              onClick={() => setAdding(false)}
            >
              Cancel
            </button>
            <h3 id="new-rule-title" className="text-[17px] font-semibold">
              New rule
            </h3>
            {/* Balances Cancel so the title stays centred. */}
            <span aria-hidden className="invisible px-1 text-[17px]">
              Cancel
            </span>
          </div>

          <form action={action}>
            <List strong inset dividers>
              <ListInput
                label={<label htmlFor="rule-kind">Match by</label>}
                inputId="rule-kind"
                type="select"
                dropdown
                name="kind"
                value={kind}
                onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
                  setKind(e.target.value as Kind)
                }
              >
                {kinds.map((k) => (
                  <option key={k.value} value={k.value}>
                    {k.label}
                  </option>
                ))}
              </ListInput>
              {kind === "mature" ? (
                // Adult titles have no value to choose: the rating decides.
                <input type="hidden" name="value" value="adult" />
              ) : (
                // Keyed on the kind so switching resets to that kind's first option.
                <ListInput
                  key={kind}
                  label={<label htmlFor="rule-value">Value</label>}
                  inputId="rule-value"
                  type="select"
                  dropdown
                  name="value"
                >
                  {options.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </ListInput>
              )}
            </List>

            <BlockTitle>Remove from</BlockTitle>
            <List strong inset dividers>
              <ListItem
                label
                title="My library"
                footer="Can be restored"
                media={
                  <Checkbox
                    component="div"
                    name="from_library"
                    checked={fromLibrary}
                    onChange={() => setFromLibrary(!fromLibrary)}
                  />
                }
              />
              <ListItem
                label
                title="MyAnimeList"
                media={
                  <Checkbox
                    component="div"
                    name="from_mal"
                    checked={remote.mal}
                    onChange={() => setRemote({ ...remote, mal: !remote.mal })}
                  />
                }
              />
              <ListItem
                label
                title="AniList"
                media={
                  <Checkbox
                    component="div"
                    name="from_anilist"
                    checked={remote.anilist}
                    onChange={() =>
                      setRemote({ ...remote, anilist: !remote.anilist })
                    }
                  />
                }
              />
              <ListButton type="submit" linkProps={{ disabled: pending }}>
                {deletes.length ? "Save and delete matches" : "Save rule"}
              </ListButton>
            </List>

            {deletes.length || state?.error ? (
              <BlockFooter inset>
                <div className="grid gap-1">
                  {deletes.length ? (
                    <p className="text-destructive">
                      Matching titles will be deleted from your{" "}
                      {deletes.join(" and ")} list now and whenever a title
                      matches later, including during syncs. This can&rsquo;t be
                      undone.
                    </p>
                  ) : null}
                  {state?.error ? (
                    <p role="alert" className="text-destructive">
                      {state.error}
                    </p>
                  ) : null}
                </div>
              </BlockFooter>
            ) : null}
          </form>
        </div>
      </Sheet>
    </>
  );
}

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef } from "react";
import { Loader2, Tag as TagIcon, TagPlus, X } from "lucide-react";
import { Button, Chip } from "konsta/react";
import { toast } from "sonner";

import { suggestTag } from "@/app/actions/suggestions";
import { tagTitle, untagTitle, type TagState } from "@/app/actions/tags";
import type { Tag } from "@/lib/data/tag-items";
import { useEditMode } from "./edit-mode";

/**
 * The title's tags, as chips linking to /discover/tag/<slug>, plus — for an
 * admin only — the picker that tags and untags from right here.
 *
 * isAdmin() is called once, on this page (app/entry/[id]/page.tsx), and the
 * boolean is threaded down as a prop. It is deliberately NOT called inside
 * this component or in AppShell: the spec calls for one admin check on one
 * page, not a check that runs on every render everywhere AppShell appears.
 *
 * Outside edit mode a title with no tags shows nothing at all — no empty
 * heading, no "No tags" row. Chips are a garnish; an absent garnish is not a
 * gap.
 *
 * The page's Edit (see edit-mode.tsx) brings up the editing controls. Remove
 * is a one-press destructive action on a page whose job is reading, so it
 * stays off the path of someone who came to check a chapter number, and the
 * chips stay links to /discover/tag/<slug> until then.
 *
 * In edit mode an admin can remove tags and add them; a reader gets the same
 * picker as "Suggest a tag", which files a suggestion an admin approves on
 * /admin/suggestions, and the reader's pending ones show as dashed chips
 * until then.
 */
export function EntryTags({
  titleId,
  tags,
  savedTagIds,
  lockedTagIds,
  allTags,
  suggestedTags = [],
  isAdmin,
}: {
  titleId: number;
  /**
   * The title's tags: the saved ones, merged with the genres both sites give
   * it right now (see mergeTags).
   */
  tags: Tag[];
  /**
   * Which of `tags` are saved on the title. Edit mode lists only these: a
   * genre shown only because a site gives it live has no saved link to
   * remove. Omitted means every tag is saved.
   */
  savedTagIds?: ReadonlySet<number>;
  /**
   * Genres MyAnimeList or AniList give this title. Shown in edit mode but
   * never removable — the server refuses it too (see untagTitle).
   */
  lockedTagIds?: ReadonlySet<number>;
  /** Every active tag, for the "add a tag" / "suggest a tag" picker. */
  allTags: Tag[];
  /** The viewer's own pending suggestions for this title. */
  suggestedTags?: Tag[];
  isAdmin: boolean;
}) {
  const { editing } = useEditMode();

  // The format (Manhwa, Novel, …) is left out: the header shows it as its own
  // badge, linking to the same tag page, so a chip here would say it twice.
  const shown = tags.filter(
    (tag) =>
      tag.kind !== "format" &&
      (!editing || !isAdmin || !savedTagIds || savedTagIds.has(tag.id)),
  );

  const pending = isAdmin ? [] : suggestedTags;

  if (shown.length === 0 && pending.length === 0 && !editing) return null;

  const taggedIds = new Set([...tags, ...pending].map((tag) => tag.id));
  const untagged = allTags.filter(
    (tag) => !taggedIds.has(tag.id) && tag.kind !== "format",
  );

  return (
    <section className="grid gap-3">
      {shown.length > 0 || pending.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {shown.map((tag) => (
            <li key={tag.id}>
              {editing && isAdmin && !lockedTagIds?.has(tag.id) ? (
                <RemovableTagChip titleId={titleId} tag={tag} />
              ) : (
                // Chip inside the link rather than rendered as one: Konsta
                // types Chip's props as a div's, so it takes no href.
                <Link
                  href={`/discover/tag/${tag.slug}`}
                  className="group rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Chip component="span" outline className="group-hover:bg-muted">
                    {tag.name}
                  </Chip>
                </Link>
              )}
            </li>
          ))}
          {pending.map((tag) => (
            <li key={tag.id}>
              <Chip
                component="span"
                outline
                title="Suggested — waiting for an admin"
                className="border-dashed text-muted-foreground"
              >
                {tag.name}
              </Chip>
            </li>
          ))}
        </ul>
      ) : null}

      {editing ? (
        <AddTagPicker
          titleId={titleId}
          options={untagged}
          action={isAdmin ? tagTitle : suggestTag}
          verb={isAdmin ? "Tag" : "Suggest"}
          label={isAdmin ? "Add a tag" : "Suggest a tag"}
        />
      ) : null}
    </section>
  );
}

/**
 * One applied tag in edit mode, as a button that removes it.
 *
 * Only rendered while editing is on; the same tag renders as a plain link to
 * its tag page otherwise. Keeping those two as separate branches rather than
 * one element that changes behaviour means the remove action cannot be
 * reached by a stray click on what looks like a link.
 *
 * Its own useActionState rather than one shared by the list: a single hook
 * would carry the previous chip's result into this one and fire its effect on
 * a chip nobody pressed — the same reason CollectionToggle and TagTitleRow
 * each keep their own.
 */
function RemovableTagChip({ titleId, tag }: { titleId: number; tag: Tag }) {
  const router = useRouter();

  const [state, action, pending] = useActionState<TagState, FormData>(
    untagTitle,
    null,
  );

  const handled = useRef<TagState>(null);

  useEffect(() => {
    if (!state || handled.current === state) return;
    handled.current = state;

    if (state.error) {
      toast.error(state.error);
      return;
    }
    // No local "removed" flag: the refresh drops this chip from the page
    // entirely, which is the honest end state — the same choice
    // TaggedTitleList makes for the admin tag page.
    router.refresh();
  }, [state, router]);

  return (
    <form action={action} className="contents">
      <input type="hidden" name="tag_id" value={tag.id} />
      <input type="hidden" name="title_id" value={titleId} />
      {/* A real submit button around the chip, rather than Chip's
          deleteButton: that is a clickable div with no label and no keyboard
          support. */}
      <button
        type="submit"
        disabled={pending}
        aria-label={`Remove tag ${tag.name}`}
        className="group rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Chip
          component="span"
          outline
          className="gap-1 transition-colors group-hover:border-alert group-hover:text-alert group-disabled:opacity-60"
        >
          {tag.name}
          {pending ? (
            <Loader2 aria-hidden className="size-3.5 animate-spin" />
          ) : (
            <X aria-hidden className="size-3.5" />
          )}
        </Chip>
      </button>
    </form>
  );
}

/**
 * The "add a tag" control: a native select plus a submit button. The admin's
 * tags the title outright; a reader's files a suggestion.
 *
 * A native <select>, not the Radix one, for the same reason TagForm's kind
 * field is native: it is already a form control that lands in FormData on its
 * own, and this control's whole job is to produce FormData for its action.
 *
 * Nothing to pick from (every active tag is already applied, or none exist)
 * collapses to a quiet hint rather than a disabled control with nothing to say.
 */
function AddTagPicker({
  titleId,
  options,
  action: submit,
  verb,
  label,
}: {
  titleId: number;
  options: Tag[];
  action: (prev: TagState, formData: FormData) => Promise<TagState>;
  verb: string;
  label: string;
}) {
  const router = useRouter();

  const [state, action, pending] = useActionState<TagState, FormData>(
    submit,
    null,
  );

  const handled = useRef<TagState>(null);

  useEffect(() => {
    if (!state || handled.current === state) return;
    handled.current = state;

    if (state.error) {
      toast.error(state.error);
      return;
    }
    router.refresh();
  }, [state, router]);

  if (options.length === 0) {
    return (
      <p className="text-xs text-muted-foreground">
        {/* Either every active tag is already on this title, or there are no
            active tags at all — either way there is nothing left to offer. */}
        <TagIcon className="mr-1 inline size-3" />
        No more tags to add.
      </p>
    );
  }

  return (
    <form action={action} className="flex items-center gap-2">
      <input type="hidden" name="title_id" value={titleId} />
      <select
        // Keyed on the option set: once a tag is applied it drops out of
        // `options` and the select remounts to its blank default, rather than
        // an uncontrolled DOM select holding on to a value that no longer has
        // a matching <option> once the just-picked tag disappears from the
        // list on refresh.
        key={options.map((tag) => tag.id).join(",")}
        name="tag_id"
        aria-label={label}
        defaultValue=""
        className="h-7 rounded-full border border-black/20 bg-transparent px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring dark:border-white/20"
      >
        <option value="" disabled>
          {label}…
        </option>
        {options.map((tag) => (
          <option key={tag.id} value={tag.id}>
            {tag.name}
          </option>
        ))}
      </select>
      <Button
        type="submit"
        small
        rounded
        inline
        outline
        disabled={pending}
        className="gap-1.5"
      >
        {pending ? <Loader2 className="size-3.5 animate-spin" /> : <TagPlus className="size-3.5" />}
        {verb}
      </Button>
    </form>
  );
}

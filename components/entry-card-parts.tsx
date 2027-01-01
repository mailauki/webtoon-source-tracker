"use client";

import Link from "next/link";
import { Fragment } from "react";
import { Check, Ellipsis, ExternalLink } from "lucide-react";
import { Button, Glass, Progressbar } from "konsta/react";

import { useShowsCardPart } from "@/components/card-parts-provider";
import {
  HiatusBadge,
  MatureBadge,
  OwnedBadge,
  sourceTitle,
  TrackedBadge,
} from "@/components/source-badge";
import type { EntryView, TrackedView } from "@/lib/data/entry-view";
import { cn } from "@/lib/utils";

/**
 * The pieces EntryCard (grid) and EntryListItem (row) both draw, so the two
 * layouts keep one vocabulary.
 */

/* ------------------------------------------------------------------------ */
/* The corner / trailing controls, shared by both layouts                   */
/* ------------------------------------------------------------------------ */

/**
 * A round tonal button on a liquid-glass disc: every control a card floats
 * over its cover (or trails its row with) is one of these.
 */
export function GlassButton({
  className,
  ...props
}: React.ComponentProps<typeof Button>) {
  return (
    <Glass className="rounded-full">
      <Button tonal rounded className={cn("size-11 px-0", className)} {...props} />
    </Glass>
  );
}

/**
 * The grid card's "In library" corner, where an untracked card has its Add
 * button. Not a button: the card itself already links to the entry.
 */
export function InLibraryMark() {
  return (
    <Glass
      className="flex size-11 items-center justify-center rounded-full"
      title="Already in your library"
    >
      <Check className="size-5" aria-hidden />
      <span className="sr-only">In library</span>
    </Glass>
  );
}

/**
 * The read-through link and the ⋯ button, as one cluster.
 *
 * Both overlay the card, so every pixel they grow is artwork they hide — the
 * read link is sized for a finger on touch and left alone on a pointer, and
 * the ⋯ button exists only on touch.
 *
 * The ⋯ is visible on touch, and on a mouse only once focused. A pointer
 * reaches these actions by right-clicking the card, so a button sitting there
 * permanently would be clutter over the artwork. But `hidden` would take it
 * out of the tab order too, and a keyboard has no right-click — leaving
 * Shift+F10 as the only way in. `sr-only` keeps it reachable by Tab and
 * announced by a screen reader while showing nothing, and focus brings it back
 * into view so a sighted keyboard user can see where they are.
 *
 * Gated by media query rather than by measuring the pointer in JS, which keeps
 * it out of the hydration path — no pop-in on the first paint of a phone.
 */
export function CardControls({
  view,
  onOpenSheet,
}: {
  view: EntryView;
  onOpenSheet: () => void;
}) {
  const shows = useShowsCardPart();
  const entry = view.entry;
  if (!entry) return null;

  const readAt = entry.readAt;

  return (
    <>
      {/* The card owns the tap; this owns the read. Always visible: on touch
      there is no hover to reveal it, and "where do I read this" is the
      question the shelf exists to answer.

      Only the primary source gets a button. The rest are in the menu, which
      is the surface built for the full list. */}
      {readAt && shows("read") && (
        <GlassButton
          component="a"
          href={readAt.url!}
          // Konsta types Button's props as a <button>'s, but passes the rest
          // through to the <a> it renders; a spread gets these past the type.
          // role overrides the role="button" Konsta puts on every Button, so
          // this is announced as the link it is.
          {...{ target: "_blank", rel: "noopener noreferrer", role: "link" }}
          title={`Read on ${readAt.sources!.name}`}
          aria-label={`Read ${view.name} on ${readAt.sources!.name}`}
        >
          <ExternalLink className="size-5" />
        </GlassButton>
      )}

      {shows("actions") && (
        <GlassButton
          type="button"
          onClick={onOpenSheet}
          aria-label={`Actions for ${view.name}`}
        >
          <Ellipsis className="size-5" />
        </GlassButton>
      )}
    </>
  );
}

/**
 * The link wrapper, or a plain div when there is nowhere to go.
 *
 * An untracked catalog title has no entry page — the Add button below the
 * cover is the whole point of that card — so it renders unwrapped rather than
 * as a dead link.
 */
export function CardLink({
  href,
  name,
  className,
  children,
}: {
  href: string | null;
  name: string;
  className: string;
  children: React.ReactNode;
}) {
  if (!href) return <div className={className}>{children}</div>;

  return (
    <Link
      href={href}
      // Labelled with the title alone. Without it the accessible name is
      // everything inside — cover alt, badges, status, progress — read out as
      // one run-on string.
      aria-label={name}
      className={className}
    >
      {children}
    </Link>
  );
}

/* ------------------------------------------------------------------------ */
/* Shared text                                                               */
/* ------------------------------------------------------------------------ */

/**
 * The secondary line under a title: "Tapas · Reading · 41 / 179".
 *
 * Each part is its own span so a part can be found (and read) on its own; the
 * separators are plain text between them.
 */
export type MetaPart = string | { text: string; title: string } | null | false | undefined;

export function MetaLine({
  parts,
  className,
}: {
  parts: MetaPart[];
  className?: string;
}) {
  const shown = parts.filter(
    (p): p is string | { text: string; title: string } => Boolean(p),
  );
  if (shown.length === 0) return null;

  return (
    <p
      className={cn(
        "truncate text-[13px] leading-[18px] text-muted-foreground mr-3",
        className,
      )}
    >
      {shown.map((part, i) => (
        <Fragment key={i}>
          {i > 0 ? " · " : null}
          {typeof part === "string" ? (
            <span>{part}</span>
          ) : (
            <span title={part.title}>{part.text}</span>
          )}
        </Fragment>
      ))}
    </p>
  );
}

/** The primary source line, or a red "No source" when nothing is recorded. */
export function SourceLine({ entry }: { entry: TrackedView }) {
  if (entry.sources.length === 0) {
    return <span className="text-destructive">No source</span>;
  }
  return <MetaLine parts={sourceParts(entry)} />;
}

/**
 * The title's primary source, with its flags as a tooltip, plus a count of
 * the other places it is read. Empty when nothing is recorded.
 */
function sourceParts(entry: NonNullable<EntryView["entry"]>): MetaPart[] {
  // Primary first — see entryView.
  const shown = entry.sources[0];
  if (!shown?.sources) return [];

  const others = entry.sources.length - 1;
  return [
    {
      text: shown.sources.name,
      title: sourceTitle({
        name: shown.sources.name,
        isPrimary: shown.is_primary,
        isPaid: shown.is_paid,
        isOfficial: shown.is_official,
        isHiatus: shown.is_hiatus,
        isOwned: shown.is_owned,
      }),
    },
    others > 0 ? `+${others}` : null,
  ];
}

/**
 * The state badges, in the order the old card settled on. "No source" is the
 * SourceLine's job, and on a grid card "In library" is the InLibraryMark's.
 */
export function StateBadges({ view, overlay }: { view: EntryView; overlay: boolean }) {
  const badges = useShowsCardPart()("badges");
  const entry = view.entry;
  return (
    <>
      {badges && entry?.onHiatus ? <HiatusBadge overlay={overlay} /> : null}
      {badges && entry?.ownedOutright ? <OwnedBadge overlay={overlay} /> : null}
      {!entry && view.entryHref && !overlay ? <TrackedBadge /> : null}
      {badges && view.mature ? <MatureBadge overlay={overlay} /> : null}
    </>
  );
}

/**
 * How far through the title the reader is, as a bar. Only for a tracked title
 * with a known length: a catalog card has no progress, and an ongoing series
 * has nothing to divide by.
 */
export function ProgressBar({
  view: { entry, total },
  className,
}: {
  view: EntryView;
  className?: string;
}) {
  const shows = useShowsCardPart();
  if (!entry || !total || !shows("progress")) return null;
  return (
    <Progressbar
      className={cn("bg-primary/20", className)}
      progress={Math.min(entry.chaptersRead / total, 1)}
    />
  );
}

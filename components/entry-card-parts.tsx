"use client";

import Link from "next/link";
import { Fragment } from "react";
import { Ellipsis, ExternalLink } from "lucide-react";
import { Button } from "konsta/react";

import {
  HiatusBadge,
  MatureBadge,
  NoSourceBadge,
  OwnedBadge,
  sourceTitle,
  TrackedBadge,
} from "@/components/source-badge";
import type { EntryView } from "@/lib/data/entry-view";
import { cn } from "@/lib/utils";

/**
 * The pieces EntryCard (grid) and EntryListItem (row) both draw, so the two
 * layouts keep one vocabulary.
 */

/* ------------------------------------------------------------------------ */
/* The corner / trailing controls, shared by both layouts                   */
/* ------------------------------------------------------------------------ */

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
      {readAt && (
        <Button
          component="a"
          href={readAt.url!}
          // Konsta types Button's props as a <button>'s, but passes the rest
          // through to the <a> it renders; a spread gets these past the type.
          // role overrides the role="button" Konsta puts on every Button, so
          // this is announced as the link it is.
          {...{ target: "_blank", rel: "noopener noreferrer", role: "link" }}
          title={`Read on ${readAt.sources!.name}`}
          aria-label={`Read ${view.name} on ${readAt.sources!.name}`}
          rounded
          className="px-2 bg-black/40 backdrop-blur"
        >
          <ExternalLink className="size-4" />
        </Button>
      )}

      <Button
        type="button"
        onClick={onOpenSheet}
        aria-label={`Actions for ${view.name}`}
        rounded
        className="px-2 bg-black/40 backdrop-blur"
      >
        <Ellipsis className="size-4" />
      </Button>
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
        "truncate text-[13px] leading-[18px] text-muted-foreground",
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

/**
 * The title's primary source, with its flags as a tooltip, plus a count of
 * the other places it is read. Null when nothing is recorded — the
 * NoSourceBadge says that instead.
 */
export function sourceParts(entry: NonNullable<EntryView["entry"]>): MetaPart[] {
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

/** The state badges, in the order the old card settled on. */
export function StateBadges({ view, overlay }: { view: EntryView; overlay: boolean }) {
  const entry = view.entry;
  return (
    <>
      {entry && entry.sources.length === 0 ? <NoSourceBadge overlay={overlay} /> : null}
      {entry?.onHiatus ? <HiatusBadge overlay={overlay} /> : null}
      {entry?.ownedOutright ? <OwnedBadge overlay={overlay} /> : null}
      {!entry && view.entryHref ? <TrackedBadge overlay={overlay} /> : null}
      {view.mature ? <MatureBadge overlay={overlay} /> : null}
    </>
  );
}


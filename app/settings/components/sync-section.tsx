"use client";

import { Button, List, ListItem } from "konsta/react";

import { AniListDisconnect } from "./anilist-disconnect";
import { MalDisconnect } from "./mal-disconnect";
import { ProTeaser } from "@/components/pro-teaser";
import { cn } from "@/lib/utils";
import { Section, nextLink } from "@/components/list-section";
import { SyncButton } from "@/components/sync-button";
import { SyncChangesButton } from "@/components/sync-changes-button";

export type Site = {
  linked: boolean;
  status: string;
  /** The connection expired: the status reads in red. */
  expired?: boolean;
};

/** Connect / Reconnect, or the Pro teaser when linking a second site needs Pro. */
function ConnectLink({ href, linked, gated }: { href: string; linked: boolean; gated: boolean }) {
  if (gated) return <ProTeaser feature="sync" />;
  return (
    <Button clear inline small rounded component={nextLink} href={href}>
      {linked ? "Reconnect" : "Connect"}
    </Button>
  );
}

export function SyncSection({
  mal,
  anilist,
  isPro,
  lastCopied,
  duplicateCount,
  refresh,
  unsynced,
}: {
  mal: Site;
  anilist: Site;
  isPro: boolean;
  /** When the sites were last copied; set only while both connections are live. */
  lastCopied: string | null;
  /** How many possible duplicates; set only once both sites are linked. */
  duplicateCount: number | null;
  /** The library's size and refresh state; set once either site is linked. */
  refresh: { count: number } & React.ComponentProps<typeof SyncButton> | null;
  /** Titles with progress saved here and not yet sent to the sites. */
  unsynced: number;
}) {
  return (
    <Section
      title="Sync"
      footer={
        <>
          <p>
            Progress you change is saved to your library and sent to your
            linked accounts straight away. Sync now also brings in changes
            made on the sites; when the same title changed in both places,
            the newer change wins.
          </p>
          {!mal.linked ? (
            <p>Searching works without MyAnimeList — connect it to add titles and sync your list.</p>
          ) : null}
        </>
      }
    >
      <List strong inset dividers>
        {unsynced > 0 ? (
          <ListItem
            title="Changes not synced"
            footer={`${unsynced} ${unsynced === 1 ? "title" : "titles"}`}
            after={<SyncChangesButton count={unsynced} />}
          />
        ) : null}
        {refresh ? (
          <ListItem
            title="Library"
            footer={`${refresh.count} series`}
            after={
              <SyncButton
                lastSyncedLabel={refresh.lastSyncedLabel}
                stale={refresh.stale}
                dueAt={refresh.dueAt}
              />
            }
          />
        ) : null}
        <ListItem
          title="MyAnimeList"
          footer={
            <span className={cn(mal.expired && "text-destructive")}>{mal.status}</span>
          }
          after={
            <div className="flex items-center gap-1">
              <ConnectLink
                href="/api/mal/connect"
                linked={mal.linked}
                gated={!mal.linked && anilist.linked && !isPro}
              />
              {mal.linked ? <MalDisconnect /> : null}
            </div>
          }
        />
        <ListItem
          title="AniList"
          footer={
            <span className={cn(anilist.expired && "text-destructive")}>
              {anilist.status}
            </span>
          }
          after={
            <div className="flex items-center gap-1">
              <ConnectLink
                href="/api/anilist/connect"
                linked={anilist.linked}
                gated={!anilist.linked && mal.linked && !isPro}
              />
              {anilist.linked ? <AniListDisconnect /> : null}
            </div>
          }
        />
        {lastCopied ? (
          <ListItem
            link
            href="/settings/copy-between-sites"
            linkComponent={nextLink}
            title="Copy between sites"
            after={lastCopied}
          />
        ) : null}
        {duplicateCount !== null ? (
          <ListItem
            link
            href="/settings/duplicates"
            linkComponent={nextLink}
            title="Possible duplicates"
            after={duplicateCount === 0 ? "None" : duplicateCount}
          />
        ) : null}
      </List>
    </Section>
  );
}

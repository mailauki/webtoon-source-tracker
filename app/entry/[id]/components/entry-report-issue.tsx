"use client";

import { List, ListButton } from "konsta/react";

const ISSUES_URL = "https://github.com/mailauki/webtoon-source-tracker/issues/new";

/**
 * A new GitHub issue, filled in with which title this is and where it lives
 * on each site — the ids are what's needed to fix a wrong match, and a
 * reader would otherwise have to dig them out.
 */
export function reportIssueUrl(title: {
  name: string;
  malMediaId: number | null;
  anilistMediaId: number | null;
}): string {
  const body = [
    `**Title:** ${title.name}`,
    `**MyAnimeList:** ${title.malMediaId === null ? "not linked" : `https://myanimelist.net/manga/${title.malMediaId}`}`,
    `**AniList:** ${title.anilistMediaId === null ? "not linked" : `https://anilist.co/manga/${title.anilistMediaId}`}`,
    "",
    "**What's wrong?**",
    "- [ ] Linked to the wrong title on MyAnimeList or AniList",
    "- [ ] Wrong details (chapters, cover, authors, tags…)",
    "- [ ] Something else",
    "",
    "**Details:**",
    "",
  ].join("\n");

  const params = new URLSearchParams({ title: `Issue with "${title.name}"`, body });
  return `${ISSUES_URL}?${params}`;
}

// ponytail: GitHub issues, so reporting needs a GitHub account; an in-app
// reports table is the upgrade if readers without one need to report.
export function EntryReportIssue(props: Parameters<typeof reportIssueUrl>[0]) {
  return (
    <List strong inset>
      <ListButton
        href={reportIssueUrl(props)}
        target="_blank"
        linkProps={{ rel: "noreferrer noopener" }}
      >
        Report an issue
      </ListButton>
    </List>
  );
}

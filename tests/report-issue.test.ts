import { describe, expect, it } from "vitest";

import { reportIssueUrl } from "@/app/entry/[id]/components/entry-report-issue";

describe("reportIssueUrl", () => {
  it("fills in the title and both sites' links", () => {
    const url = new URL(
      reportIssueUrl({ name: "Too Close for Comfort", malMediaId: 197652, anilistMediaId: 204514 }),
    );
    expect(url.pathname).toBe("/mailauki/webtoon-source-tracker/issues/new");
    expect(url.searchParams.get("title")).toBe('Issue with "Too Close for Comfort"');
    const body = url.searchParams.get("body")!;
    expect(body).toContain("https://myanimelist.net/manga/197652");
    expect(body).toContain("https://anilist.co/manga/204514");
  });

  it("says when a site has no entry rather than linking /manga/null", () => {
    const body = new URL(
      reportIssueUrl({ name: "X", malMediaId: null, anilistMediaId: 5 }),
    ).searchParams.get("body")!;
    expect(body).toContain("**MyAnimeList:** not linked");
    expect(body).not.toContain("null");
  });
});

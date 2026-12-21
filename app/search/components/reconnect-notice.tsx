"use client";

import Link from "next/link";
import { Block } from "konsta/react";

/**
 * Shown when the MyAnimeList connection has expired. Searching no longer
 * depends on it — the catalog half falls back to the app's own client id —
 * so it says what an expired connection actually costs now: adding a title
 * still writes to MyAnimeList, and that needs a live token.
 */
export function ReconnectNotice() {
  return (
    <Block strong inset className="text-[15px] leading-5 text-destructive">
      Your MyAnimeList connection expired. Search still works, but you cannot
      add titles until you{" "}
      <Link href="/api/mal/connect" className="font-semibold text-primary">
        reconnect
      </Link>
      .
    </Block>
  );
}

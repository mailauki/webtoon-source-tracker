"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { useIsOffline } from "@/lib/hooks/use-is-offline";
import { claimOutbox, flushOutbox } from "@/lib/progress/outbox";

/**
 * Sends progress edits made offline (lib/progress/outbox.ts) once the
 * connection is back — or on the next visit, if the tab was closed first —
 * then re-renders the page with them saved.
 */
export function OutboxFlusher({ userId }: { userId: string }) {
  const router = useRouter();
  const offline = useIsOffline();

  useEffect(() => {
    claimOutbox(userId);
    if (offline) return;
    let current = true;
    void flushOutbox().then((sent) => {
      if (sent > 0 && current) router.refresh();
    });
    return () => {
      current = false;
    };
  }, [userId, offline, router]);

  return null;
}

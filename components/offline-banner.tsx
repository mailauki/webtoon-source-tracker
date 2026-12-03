"use client";

import { WifiOff } from "lucide-react";

import { useIsOffline } from "@/lib/hooks/use-is-offline";

/**
 * Shown while the connection is gone. Pages already visited still open (see
 * public/sw.js), and edits wait and send themselves on reconnect — Next's
 * `useOffline` holds Server Actions until the network is back.
 */
export function OfflineBanner() {
  const offline = useIsOffline();
  if (!offline) return null;

  return (
    <div
      role="status"
      className="flex items-center justify-center gap-2 bg-secondary px-4 py-2 text-[13px] text-secondary-foreground"
    >
      <WifiOff aria-hidden className="size-4" />
      Offline — showing saved pages. Changes will send when you reconnect.
    </div>
  );
}

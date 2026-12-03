"use client";

import { useOffline } from "next/offline";
import { useSyncExternalStore } from "react";

function subscribe(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

/**
 * Offline by either account: Next's (a request to the app failed) or the
 * browser's own `navigator.onLine`. Next's alone starts false and only flips
 * on an `offline` event or a failed request, so a page opened from the
 * service worker's cache while already offline would not know.
 */
export function useIsOffline(): boolean {
  const framework = useOffline();
  const browser = useSyncExternalStore(
    subscribe,
    () => !navigator.onLine,
    () => false,
  );
  return framework || browser;
}

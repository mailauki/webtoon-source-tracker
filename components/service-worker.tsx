"use client";

import { useEffect } from "react";

/** Registers public/sw.js, which keeps visited pages readable offline. */
export function ServiceWorker() {
  useEffect(() => {
    // Not in development: a cached page there hides the change being made.
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch((cause) => {
      console.error("[sw] registration failed:", cause);
    });
  }, []);
  return null;
}

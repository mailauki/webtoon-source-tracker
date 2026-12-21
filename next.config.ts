import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Detects a lost connection, holds navigations and Server Actions, and
    // retries them once it is back — the offline half of public/sw.js. Also
    // what useOffline() (components/offline-banner.tsx) reads.
    useOffline: true,
  },
  images: {
    // MyAnimeList cover art.
    //
    // Covers currently render with `unoptimized` and so never reach the
    // optimizer — see components/cover-image.tsx for why. This stays because
    // it is what the optimizer checks against: without the host listed, every
    // cover 400s the moment that prop comes off again.
    remotePatterns: [
      {
        protocol: "https",
        hostname: "cdn.myanimelist.net",
        pathname: "/images/**",
      },
      {
        protocol: "https",
        hostname: "s4.anilist.co",
        pathname: "/file/anilistcdn/media/manga/**",
      },
    ],
  },
  // Your own collections moved onto /discover, beside the curated ones. Kept
  // so old bookmarks and links land in the right place.
  // The service worker must never be served stale, or a fix to it would
  // wait on the browser's HTTP cache (Next's PWA guide).
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          // This policy governs the worker's own fetch(), so connect-src
          // names the cover hosts it caches; without them every cover went
          // blank. Keep in step with COVER_HOSTS in public/sw.js — any other
          // image is left to the browser, untouched by the worker.
          {
            key: "Content-Security-Policy",
            value:
              "default-src 'self'; script-src 'self'; connect-src 'self' https://cdn.myanimelist.net https://s4.anilist.co",
          },
        ],
      },
    ];
  },
  async redirects() {
    return [
      { source: "/collections", destination: "/discover", permanent: true },
      {
        source: "/collections/:id",
        destination: "/discover/collections/:id",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;

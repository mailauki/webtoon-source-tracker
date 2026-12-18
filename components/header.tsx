"use client";

import Image from "next/image";
import Link from "next/link";

import { HeaderTabs } from "@/components/tab-nav";
import { cn } from "@/lib/utils";

/**
 * The floating wordmark and the desktop tabs. Slides away while the page
 * scrolls down and comes back on the way up; Main decides which.
 *
 * The logo gives way to a page's back link: both live in the top-left corner.
 *
 * The header spans the full width over the page's navbar, so it passes clicks
 * through: only the logo and the tabs take them. Otherwise the navbar's
 * right-hand action (Edit, Sync changes) is unclickable under it.
 *
 * The logo skips the image optimizer: at 32px even a 3x screen wants only
 * 96px. It stays `alt=""`; the wordmark beside it is the link's name.
 */
export default function Header({ hideToolbar }: { hideToolbar: boolean }) {
  return (
    <header
      className={cn(
        "pointer-events-none fixed left-0 top-0 z-50 mt-5 flex w-full grow gap-4 px-4 transition-transform duration-400 ease-in-out",
        hideToolbar ? "-translate-y-20" : "translate-y-0",
      )}
    >
      <Link
        href="/"
        // Hidden on a pushed page: its navbar's back link takes this corner.
        className="pointer-events-auto flex w-fit items-center gap-2 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [main:has([data-nav-back])_&]:hidden"
      >
        <Image
          src="/android-chrome-192x192.png"
          alt=""
          width={192}
          height={192}
          preload
          unoptimized
          className="size-8 rounded-[8px]"
        />
        <span className="text-[17px] font-semibold text-foreground max-lg:hidden">
          Source<span className="text-brand">Tracker</span>
        </span>
      </Link>
      <HeaderTabs />
    </header>
  );
}

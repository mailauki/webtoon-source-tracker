"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import { Tabbar, TabbarLink } from "konsta/react";
import { Compass, LibraryBig, Search, Settings } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * The app's four tabs. `also` lists the pages pushed from a tab, which keep
 * it selected the way a navigation stack does on iOS: an entry is opened from
 * the library, and admin from settings.
 */
const TABS = [
  { href: "/library", label: "Library", Icon: LibraryBig, also: ["/entry"] },
  { href: "/search", label: "Search", Icon: Search, also: [] },
  { href: "/discover", label: "Discover", Icon: Compass, also: [] },
  { href: "/settings", label: "Settings", Icon: Settings, also: ["/admin"] },
] as const;

function isActive(pathname: string, tab: (typeof TABS)[number]) {
  return [tab.href, ...tab.also].some((prefix) => pathname.startsWith(prefix));
}

/** The bottom tab bar, for phones. */
export function TabNav() {
  const pathname = usePathname();

  return (
    <Tabbar
      labels
      icons
      className="md:hidden"
      style={{ position: "fixed", bottom: 0, left: 0, right: 0 }}
    >
      {TABS.map((tab) => (
        <TabbarLink
          key={tab.href}
          active={isActive(pathname, tab)}
          component={Link}
          linkProps={{ href: tab.href }}
          label={tab.label}
          icon={<tab.Icon className="size-6" aria-hidden />}
        />
      ))}
    </Tabbar>
  );
}

/**
 * The same tabs at the top on a wide screen, as iPadOS draws a tab bar: one
 * floating capsule with the selected tab raised out of it. Hidden on a phone,
 * where the bottom bar has them.
 */
export function HeaderTabs() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Main"
      className="inline-flex gap-0.5 rounded-full bg-secondary/80 p-1 max-md:hidden"
    >
      {TABS.map((tab) => {
        const active = isActive(pathname, tab);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex min-h-9 items-center gap-1.5 rounded-full px-4 text-[15px] leading-5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              active
                ? "bg-card font-semibold text-primary shadow-[0_1px_3px_rgba(0,0,0,0.15)]"
                : "text-foreground hover:bg-card/50",
            )}
          >
            <tab.Icon aria-hidden className="size-4" />
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}

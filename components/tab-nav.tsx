"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Glass,
  Segmented,
  SegmentedButton,
  Tabbar,
  TabbarLink,
  ToolbarPane,
} from "konsta/react";
import { Compass, LibraryBig, Search, Settings } from "lucide-react";

/**
 * The app's four tabs. `also` lists the pages pushed from a tab, which keep
 * it selected the way a navigation stack does on iOS: an entry is opened from
 * the library, and admin and Pro from settings.
 *
 * Search is last: the phone bar floats it on its own, beside the others.
 */
const TABS = [
  { href: "/library", label: "Library", Icon: LibraryBig, also: ["/entry"] },
  { href: "/discover", label: "Discover", Icon: Compass, also: [] },
  { href: "/settings", label: "Settings", Icon: Settings, also: ["/admin", "/pro"] },
  { href: "/search", label: "Search", Icon: Search, also: [] },
] as const;
const BAR_TABS = TABS.slice(0, -1);
const SEARCH_TAB = TABS[TABS.length - 1];

function isActive(pathname: string, tab: (typeof TABS)[number]) {
  // Whole segments only: "/library" and "/library/x" match, "/libraryx" does not.
  return [tab.href, ...tab.also].some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

/** The bottom tab bar, for phones, with search as a separate round button. */
export function TabNav() {
  const pathname = usePathname();
  // On a Search page only the round button is selected. With no bar tab
  // active, Konsta parks its glass highlight at index -1, just left of the
  // first tab, so hide it (the pane's only <span> child) rather than let it
  // fall back onto a tab.
  const barHasActive = BAR_TABS.some((tab) => isActive(pathname, tab));

  return (
    <>
      <Tabbar
        labels
        icons
        className="md:hidden"
        style={{ position: "fixed", bottom: 0, left: 0, right: 0 }}
      >
        <ToolbarPane className={barHasActive ? "mr-30" : "mr-30 [&>span]:hidden"}>
          {BAR_TABS.map((tab) => (
            <TabbarLink
              key={tab.href}
              active={isActive(pathname, tab)}
              component={Link}
              linkProps={{ href: tab.href }}
              label={tab.label}
              icon={<tab.Icon className="size-6" aria-hidden />}
            />
          ))}
        </ToolbarPane>
      </Tabbar>
      <div className="fixed bottom-safe-4 right-safe-4 z-20 md:hidden">
        <Glass className="size-20 rounded-full">
          <TabbarLink
            active={isActive(pathname, SEARCH_TAB)}
            component={Link}
            linkProps={{ href: SEARCH_TAB.href }}
            aria-label={SEARCH_TAB.label}
            className="size-20"
            icon={<SEARCH_TAB.Icon className="size-8" aria-hidden />}
          />
        </Glass>
      </div>
    </>
  );
}

/**
 * The same tabs at the top on a wide screen, as iPadOS draws a tab bar: one
 * floating capsule with the selected tab raised out of it. Hidden on a phone,
 * where the bottom bar has them.
 */
export function HeaderTabs() {
  const pathname = usePathname();
  const router = useRouter();

  return (
    // Full width only to centre the tabs, so it passes clicks through: it
    // sits above the page's navbar, whose back link and right-hand action
    // (the entry page's Edit) would otherwise be unclickable under it.
    <div className="pointer-events-none fixed flex w-full grow items-center justify-center px-2">
      <Glass
        component="nav"
        aria-label="Main"
        className="pointer-events-auto w-fit mr-8 rounded-full max-md:hidden"
      >
        <Segmented strong rounded className="w-md">
          {TABS.map((tab) => {
            const active = isActive(pathname, tab);
            return (
              <SegmentedButton
                key={tab.href}
                active={active}
                aria-current={active ? "page" : undefined}
                onClick={() => router.push(tab.href)}
                className="gap-2"
              >
                <tab.Icon aria-hidden className="size-4" />
                {tab.label}
              </SegmentedButton>
            );
          })}
        </Segmented>
      </Glass>
    </div>
  );
}

"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import { Tabbar, TabbarLink } from "konsta/react";
import { Compass, LibraryBig, Search, Settings } from "lucide-react";

const TABS = [
  { href: "/library", label: "Library", Icon: LibraryBig },
  { href: "/search", label: "Search", Icon: Search },
  { href: "/discover", label: "Discover", Icon: Compass },
  { href: "/settings", label: "Settings", Icon: Settings },
] as const;

export function TabNav() {
  const pathname = usePathname();

  return (
    <Tabbar
      labels
      icons
      className="md:hidden"
      style={{ position: "fixed", bottom: 0, left: 0, right: 0 }}
    >
      {TABS.map(({ href, label, Icon }) => (
        <TabbarLink
          key={href}
          active={pathname.startsWith(href)}
          component={Link}
          linkProps={{ href }}
          label={label}
          icon={<Icon className="size-6" aria-hidden />}
        />
      ))}
    </Tabbar>
  );
}

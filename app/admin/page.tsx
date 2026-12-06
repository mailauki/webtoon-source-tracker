import Link from "next/link";
import { ChevronRight, Inbox, Layers, Tags } from "lucide-react";

import { AppShell } from "@/components/app-shell";
import NavToolbar from "@/components/nav-toolbar";
import { Group, rowClass } from "@/components/grouped-list";
import { cn } from "@/lib/utils";
import { getAdminCounts } from "@/lib/data/admin";
import { countPendingSuggestions } from "@/lib/data/suggestions";

export const metadata = { title: "Admin" };

/**
 * Admin index: three counts and the two management areas.
 *
 * No verifyAdmin() call here — the layout already ran it, and the DAL's
 * cache() means a second call in this page would just be a redundant memo
 * hit, not a second real check. Same reasoning AppShell uses for
 * verifySession().
 *
 * Retired collections are included in the collections count (see
 * getAdminCounts / getAllCuratedCollections), so this number can be larger
 * than what /discover shows — that is the point of an admin-facing count.
 *
 * `taggedTitles` counts rows in title_tags, not distinct titles: a title
 * wearing three tags contributes three. The label says "tag assignments" for
 * that reason. The query is deliberately left alone — as a measure of how
 * much tagging has been done it is the more useful of the two numbers, and it
 * is one cheap count instead of a distinct scan.
 */
export default async function AdminPage() {
  const [counts, pending] = await Promise.all([
    getAdminCounts(),
    countPendingSuggestions(),
  ]);

  const rows = [
    {
      href: "/admin/collections",
      Icon: Layers,
      title: "Collections",
      subtitle: "Curated shelves shown on Discover, retired ones included.",
      count: counts.collections,
    },
    {
      href: "/admin/tags",
      Icon: Tags,
      title: "Tags",
      subtitle: `${counts.taggedTitles} tag assignment${counts.taggedTitles === 1 ? "" : "s"} across the catalog.`,
      count: counts.tags,
    },
    {
      href: "/admin/suggestions",
      Icon: Inbox,
      title: "Suggestions",
      subtitle: "Tags and collections readers have suggested, waiting for review.",
      count: pending,
    },
  ];

  return (
    <AppShell>
      <NavToolbar pageTitle="Admin" back={{ href: "/settings", label: "Settings" }} />
      <div className="mx-auto grid w-full max-w-3xl gap-6">
        <p className="px-1 text-[15px] leading-5 text-muted-foreground">
          Manage the curated collections and tags every reader sees on Discover.
        </p>

        <Group>
          {rows.map(({ href, Icon, title, subtitle, count }) => (
            <Link
              key={href}
              href={href}
              className={cn(
                rowClass,
                "transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
              )}
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-primary text-primary-foreground">
                <Icon aria-hidden className="size-5" />
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="font-semibold">{title}</span>
                <span className="text-[13px] leading-[18px] text-muted-foreground">
                  {subtitle}
                </span>
              </span>
              <span className="text-[17px] text-muted-foreground tabular-nums">
                {count}
              </span>
              <ChevronRight aria-hidden className="size-5 text-muted-foreground" />
            </Link>
          ))}
        </Group>
      </div>
    </AppShell>
  );
}

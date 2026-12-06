import { notFound } from "next/navigation";

import { AppShell } from "@/components/app-shell";
import { BackLink } from "@/components/grouped-list";
import { CollectionFilters } from "../../components/collection-filters";
import { verifySession } from "@/lib/auth/dal";
import type { CollectionItem } from "@/lib/data/collection-items";
import { getCollectionTargets, getTrackedEntries } from "@/lib/data/collections";
import { getIsPro } from "@/lib/data/pro";
import { getSources } from "@/lib/data/sources";
import { getTagBySlug, getTitlesForTag } from "@/lib/data/tags";

export async function generateMetadata({
  params,
}: PageProps<"/discover/tag/[slug]">) {
  const { slug } = await params;
  const tag = await getTagBySlug(slug);
  return { title: tag ? tag.name : "Not found" };
}

/**
 * Every catalog title carrying one tag — browse-by-tag's "see all".
 *
 * Modeled on app/discover/[slug]/page.tsx, the curated-collection detail page.
 * getTagBySlug already filters on is_active, so notFound() here covers both
 * an unknown slug and a retired tag with the same call: is_active is how a
 * tag is withdrawn, and a retired one should stop being a reachable page.
 */
export default async function TagPage({
  params,
}: PageProps<"/discover/tag/[slug]">) {
  await verifySession();

  const { slug } = await params;
  const tag = await getTagBySlug(slug);

  if (!tag) notFound();

  const [titles, tracked, sources, isPro, collections] = await Promise.all([
    getTitlesForTag(tag.id),
    getTrackedEntries(),
    getSources(),
    getIsPro(),
    getCollectionTargets(),
  ]);

  // There is no collection_items row here — a tag link is not a shelf
  // placement — so the catalog id doubles as the item id and the React key.
  // `removable` is never passed for this page, so nothing reads it to build
  // a remove form.
  const items: CollectionItem[] = titles.map((title) => ({
    id: title.id,
    position: 0,
    note: null,
    media_titles: title,
    entryId: tracked.get(title.id)?.entryId ?? null,
    tracked: tracked.get(title.id) ?? null,
  }));

  return (
    <AppShell
      secondaryRow={
        <div className="flex items-center justify-between gap-2">
          <BackLink href="/discover" label="Discover" />
        </div>
      }
    >
      <div className="grid gap-6">
        <div className="grid gap-1 px-1">
          <h1 className="text-[34px] font-bold leading-[41px] text-balance">
            {tag.name}
          </h1>
          {tag.description ? (
            <p className="text-sm text-muted-foreground">{tag.description}</p>
          ) : null}
          <p className="text-[13px] leading-[18px] text-muted-foreground">
            {titles.length} {titles.length === 1 ? "title" : "titles"}
          </p>
        </div>

        <CollectionFilters items={items} catalog={sources} collections={collections} isPro={isPro} />
      </div>
    </AppShell>
  );
}

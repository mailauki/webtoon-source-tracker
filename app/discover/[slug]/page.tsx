import { notFound } from "next/navigation";

import { AppShell } from "@/components/app-shell";
import { BackLink } from "@/components/grouped-list";
import { CollectionFilters } from "../components/collection-filters";
import { verifySession } from "@/lib/auth/dal";
import { getCollectionTargets, getCuratedCollection } from "@/lib/data/collections";
import { getIsPro } from "@/lib/data/pro";
import { getSources } from "@/lib/data/sources";

export async function generateMetadata({
  params,
}: PageProps<"/discover/[slug]">) {
  const { slug } = await params;
  const collection = await getCuratedCollection(slug);
  return { title: collection ? collection.name : "Not found" };
}

/**
 * Everything in one curated collection — the shelf's "see all".
 *
 * A grid rather than the sideways row: this page exists precisely because the
 * shelf could not show the whole thing.
 */
export default async function CollectionPage({
  params,
}: PageProps<"/discover/[slug]">) {
  await verifySession();

  const { slug } = await params;
  const [collection, sources, isPro, collections] = await Promise.all([
    getCuratedCollection(slug),
    getSources(),
    getIsPro(),
    getCollectionTargets(),
  ]);

  // Covers three cases that should be indistinguishable from outside: no such
  // slug, a collection that has been retired (is_active false), and a user
  // collection whose slug was guessed — user rows have no slug at all, so they
  // can never be reached here.
  if (!collection) notFound();

  return (
    <AppShell
      // Same sticky back link the entry page uses, so the way out of a detail
      // view is in the same place across the app.
      secondaryRow={
        <div className="flex items-center justify-between gap-2">
          <BackLink href="/discover" label="Discover" />
        </div>
      }
    >
      <div className="grid gap-6">
        <div className="grid gap-1 px-1">
          <h1 className="text-[34px] font-bold leading-[41px] text-balance">
            {collection.name}
          </h1>
          {collection.description ? (
            <p className="text-sm text-muted-foreground">
              {collection.description}
            </p>
          ) : null}
          <p className="text-[13px] leading-[18px] text-muted-foreground">
            {collection.items.length}{" "}
            {collection.items.length === 1 ? "title" : "titles"}
          </p>
        </div>

        <CollectionFilters items={collection.items} catalog={sources} collections={collections} isPro={isPro} />
      </div>
    </AppShell>
  );
}

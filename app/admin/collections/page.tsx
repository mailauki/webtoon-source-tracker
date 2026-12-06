
import { AppShell } from "@/components/app-shell";
import NavToolbar from "@/components/nav-toolbar";
import { CuratedCollectionList } from "./components/curated-collection-list";
import { NewCollectionButton } from "./components/new-collection-button";
import { getAllCuratedCollections } from "@/lib/data/admin";

export const metadata = { title: "Collections · Admin" };

/**
 * The curated shelves behind /discover: everything that exists, retired
 * included.
 *
 * No verifyAdmin() call — app/admin/layout.tsx already ran it, and the DAL's
 * cache() makes a second call a memo hit rather than a second real check.
 * Same reasoning AppShell uses for verifySession().
 */
export default async function AdminCollectionsPage() {
  const collections = await getAllCuratedCollections();

  return (
    <AppShell>
      <NavToolbar back={{ href: "/admin", label: "Admin" }} right={<NewCollectionButton />} />
      <CuratedCollectionList collections={collections} />
    </AppShell>
  );
}

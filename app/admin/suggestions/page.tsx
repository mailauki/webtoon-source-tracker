import { AppShell } from "@/components/app-shell";
import NavToolbar from "@/components/nav-toolbar";
import { getPendingSuggestions } from "@/lib/data/suggestions";
import { CollectionSuggestionsSection } from "./components/collection-suggestions-section";
import { TagSuggestionsSection } from "./components/tag-suggestions-section";

export const metadata = { title: "Suggestions · Admin" };

/**
 * Reader suggestions waiting on an admin: tags for titles, and collections
 * for Discover.
 *
 * No verifyAdmin() call — app/admin/layout.tsx already ran it.
 */
export default async function AdminSuggestionsPage() {
  const { tags, collections } = await getPendingSuggestions();

  return (
    <AppShell>
      <NavToolbar back={{ href: "/admin", label: "Admin" }} />
      <div className="grid gap-8">
        <TagSuggestionsSection tags={tags} />
        <CollectionSuggestionsSection collections={collections} />
      </div>
    </AppShell>
  );
}

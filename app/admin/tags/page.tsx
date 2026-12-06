
import { AppShell } from "@/components/app-shell";
import NavToolbar from "@/components/nav-toolbar";
import { NewTagButton } from "./components/new-tag-button";
import { TagList } from "./components/tag-list";
import { getAllTags } from "@/lib/data/admin";

export const metadata = { title: "Tags · Admin" };

/**
 * The tag vocabulary: everything that exists, and the controls to change it.
 *
 * No verifyAdmin() call — app/admin/layout.tsx already ran it, and the DAL's
 * cache() makes a second call a memo hit rather than a second real check.
 * Same reasoning AppShell uses for verifySession().
 *
 * getAllTags() returns retired tags too. That is the whole reason this page
 * differs from /discover: `is_active` is presentation, and the surface that
 * sets it has to be able to see what it set.
 */
export default async function AdminTagsPage() {
  const tags = await getAllTags();

  return (
    <AppShell>
      <NavToolbar back={{ href: "/admin", label: "Admin" }} right={<NewTagButton />} />
      <TagList tags={tags} />
    </AppShell>
  );
}

import Link from "next/link";

import { tagEmoji } from "@/lib/data/tag-emoji";
import { KIND_LABELS, type Tag, type TagGroup } from "@/lib/data/tag-items";

/**
 * Every category, grouped by kind — the body of /discover/categories.
 *
 * Each pill is a link to /discover/tag/<slug>, the page that already answers
 * "everything carrying this tag", and the page a title's own chips have always
 * gone to (app/entry/[id]/components/entry-tags.tsx). This grid is the way in for somebody
 * who has not opened a title yet: until now those pages could only be reached
 * from a chip on a series you were already looking at, which meant you had to
 * know what you wanted before you could browse for it.
 *
 * A Server Component, and nothing here holds state. The categories briefly
 * lived on /discover itself, where they had to be capped per kind and unfolded
 * with a button so they could not push the first shelf off the screen. On a
 * page of their own there is nothing to compete with, so every category shows
 * at once and the whole thing renders without a line of client JavaScript.
 */
export function CategoryGrid({ groups }: { groups: TagGroup[] }) {
  return (
    <div className="grid gap-6">
      {groups.map((group) => (
        <section key={group.kind} className="grid gap-2.5">
          <h2 className="px-1 text-xl font-semibold leading-[25px]">
            {KIND_LABELS[group.kind]}
          </h2>

          <ul className="flex flex-wrap gap-2">
            {group.tags.map((tag) => (
              <li key={tag.id}>
                <CategoryPill tag={tag} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/**
 * One category, as a pill linking to its tag page.
 *
 * The glyph is `aria-hidden`. It is decoration chosen by slug, and an emoji
 * read aloud before every category name would triple the length of the list
 * without adding a word of meaning — the link's accessible name should be the
 * category, which is what the page it opens is called.
 */
function CategoryPill({ tag }: { tag: Tag }) {
  return (
    <Link
      href={`/discover/tag/${tag.slug}`}
      title={tag.description ?? undefined}
      className="inline-flex min-h-11 items-center gap-2 rounded-full bg-card py-1.5 pr-[18px] pl-1.5 text-[15px] font-semibold leading-5 whitespace-nowrap text-foreground transition-colors hover:bg-primary hover:text-primary-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      <span
        aria-hidden
        className="grid size-8 shrink-0 place-items-center rounded-full bg-secondary text-[15px] leading-none"
      >
        {tagEmoji(tag)}
      </span>
      {tag.name}
    </Link>
  );
}

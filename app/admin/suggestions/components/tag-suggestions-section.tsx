import { SuggestionReview } from "@/components/admin/suggestion-review";
import { displayTitle } from "@/lib/data/display-title";
import type { getPendingSuggestions } from "@/lib/data/suggestions";
import { Empty } from "./empty";

type TagSuggestion = Awaited<ReturnType<typeof getPendingSuggestions>>["tags"][number];

export function TagSuggestionsSection({ tags }: { tags: TagSuggestion[] }) {
  return (
    <section className="grid gap-3">
      <h2 className="px-1 text-xl font-semibold leading-[25px]">Tags</h2>
      {tags.length === 0 ? (
        <Empty>No tag suggestions.</Empty>
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-2xl bg-card">
          {tags.map((s) => (
            <li key={s.id}>
              <SuggestionReview kind="tag" id={s.id}>
                <p className="truncate text-sm">
                  <span className="font-medium">{s.tag.name}</span>
                  <span className="text-muted-foreground"> on </span>
                  <span className="font-medium">{displayTitle(s.title)}</span>
                </p>
              </SuggestionReview>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

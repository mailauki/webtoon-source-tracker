import { SuggestionReview } from "@/components/admin/suggestion-review";
import { displayTitle } from "@/lib/data/display-title";
import type { getPendingSuggestions } from "@/lib/data/suggestions";
import { Empty } from "./empty";

type CollectionSuggestion = Awaited<
  ReturnType<typeof getPendingSuggestions>
>["collections"][number];

export function CollectionSuggestionsSection({
  collections,
}: {
  collections: CollectionSuggestion[];
}) {
  return (
    <section className="grid gap-3">
      <div className="grid gap-0.5">
        <h2 className="px-1 text-xl font-semibold leading-[25px]">Collections</h2>
        <p className="px-1 text-[13px] leading-[18px] text-muted-foreground">
          Approving adds a copy to Discover as a curated collection,
          editable under Collections.
        </p>
      </div>
      {collections.length === 0 ? (
        <Empty>No collection suggestions.</Empty>
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-2xl bg-card">
          {collections.map((s) => (
            <li key={s.id}>
              <SuggestionReview kind="collection" id={s.id}>
                <p className="truncate text-sm font-medium">{s.name}</p>
                {s.description ? (
                  <p className="truncate text-xs text-muted-foreground">
                    {s.description}
                  </p>
                ) : null}
                <p className="line-clamp-2 text-xs text-muted-foreground">
                  {s.titles.length} {s.titles.length === 1 ? "title" : "titles"}
                  {s.titles.length > 0 ? ": " : ""}
                  {s.titles.map(displayTitle).join(", ")}
                </p>
              </SuggestionReview>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

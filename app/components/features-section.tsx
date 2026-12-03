import { BookMarked, Layers, RefreshCw } from "lucide-react";

const FEATURES = [
  {
    icon: Layers,
    title: "One title, every source",
    body: "Record each platform you read a series on — with its own URL, chapter count, and notes. Started on WEBTOON and moved to Tapas? Both are kept, so you always know where you left off.",
  },
  {
    icon: RefreshCw,
    title: "Synced with MyAnimeList",
    body: "Connect your MAL account and your list comes across: titles, covers, status, and progress. Update progress here and it writes straight back to MAL.",
  },
  {
    icon: BookMarked,
    title: "Yours to keep",
    body: "MyAnimeList is a connection, not a login — unlink and relink whenever you like without losing your account or the source assignments you built up.",
  },
];

export function FeaturesSection() {
  return (
    <section className="border-t border-border bg-muted/30 px-6 py-16">
      <div className="mx-auto grid max-w-5xl gap-10 sm:grid-cols-3 sm:gap-8">
        {FEATURES.map(({ icon: Icon, title, body }) => (
          <div key={title} className="flex flex-col gap-3">
            <span className="flex size-9 items-center justify-center rounded-md bg-brand/15 text-brand">
              <Icon className="size-4.5" />
            </span>
            <h2 className="font-display font-semibold">{title}</h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {body}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

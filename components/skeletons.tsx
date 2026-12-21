import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/*
 * Pieces shared by the loading.tsx files. Each one mirrors the real
 * component's box — the same grid columns, the same 3/4 cover — so the page
 * replaces the skeleton without the layout jumping.
 */

/** The title and its subtitle line, as every page heading draws them. */
export function HeadingSkeleton({ title = "w-40", line = "w-72" }) {
  return (
    <div className="grid gap-1">
      <Skeleton className={`h-8 ${title}`} />
      <Skeleton className={`h-5 max-w-full ${line}`} />
    </div>
  );
}

/**
 * One EntryCard: the cover, then its text. `tracked` adds the status,
 * source and progress lines a library card has and a catalog card does not.
 */
export function CardSkeleton({ tracked = true }: { tracked?: boolean }) {
  return (
    <div className="overflow-hidden rounded-md bg-card">
      <Skeleton className="aspect-3/4 w-full rounded-none" />
      <div className="grid gap-1.5 p-3">
        {tracked ? <Skeleton className="h-3 w-16" /> : null}
        <Skeleton className="h-4 w-4/5" />
        {tracked ? (
          <>
            <Skeleton className="h-3 w-1/2" />
            <Skeleton className="h-3 w-12" />
          </>
        ) : null}
      </div>
    </div>
  );
}

/** The library / collection / tag grid of EntryCards. */
export function CardGridSkeleton({
  count = 10,
  tracked,
  className,
}: {
  count?: number;
  tracked?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "grid grid-cols-2 items-stretch gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5",
        className,
      )}
    >
      {Array.from({ length: count }).map((_, i) => (
        <CardSkeleton key={i} tracked={tracked} />
      ))}
    </div>
  );
}

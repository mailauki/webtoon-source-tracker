import { ShellSkeleton } from "@/components/app-shell";
import NavToolbar from "@/components/nav-toolbar";
import { CardSkeleton } from "@/components/skeletons";
import { Skeleton } from "@/components/ui/skeleton";

export default function DiscoverLoading() {
  return (
    <ShellSkeleton>
      <NavToolbar
        pageTitle="Discover"
        // The collection tabs and New collection, as DiscoverTabs lays them.
        subnavbar={
          <div className="flex w-full items-center justify-between gap-2">
            <Skeleton className="h-9 w-full max-w-sm rounded-full" />
            <Skeleton className="h-11 w-40 shrink-0 rounded-full" />
          </div>
        }
      />

      <div className="my-8 grid gap-1.5 px-4">
        <Skeleton className="h-4 w-full max-w-xl" />
        <Skeleton className="h-4 w-2/3 max-w-sm" />
      </div>

      {/* The inset list: Browse by category, and Surprise me. */}
      <div className="mx-4 divide-y divide-border overflow-hidden rounded-2xl bg-card">
        {Array.from({ length: 2 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 px-4 py-3">
            <Skeleton className="size-5 rounded-md" />
            <div className="grid grow gap-1.5">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-3 w-56 max-w-full" />
            </div>
          </div>
        ))}
      </div>

      {/* Two shelves' worth. The real page renders as many as there are
          collections, but a skeleton that guessed high would jump the layout
          more than one that guesses low. */}
      {Array.from({ length: 2 }).map((_, shelf) => (
        <section key={shelf} className="mt-8 grid gap-3">
          <div className="flex items-end justify-between gap-4 px-4">
            <div className="grid gap-1.5">
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-4 w-64 max-w-full" />
            </div>
            <Skeleton className="h-8 w-20 rounded-full" />
          </div>
          <div className="flex gap-3 overflow-hidden px-4 pb-2">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="w-[150px] shrink-0 sm:w-[170px]">
                <CardSkeleton tracked={false} />
              </div>
            ))}
          </div>
        </section>
      ))}
    </ShellSkeleton>
  );
}

import { ShellSkeleton } from "@/components/app-shell";
import NavToolbar from "@/components/nav-toolbar";
import { CardGridSkeleton } from "@/components/skeletons";
import { Skeleton } from "@/components/ui/skeleton";

export default function LibraryLoading() {
  return (
    <ShellSkeleton>
      <NavToolbar
        pageTitle="Library"
        // The filter menu, the view switch and Select, as LibraryToolbar lays them.
        subnavbar={
          <div className="flex w-full items-center gap-2">
            <Skeleton className="h-9 grow rounded-full" />
            <Skeleton className="h-9 w-24 rounded-full" />
            <Skeleton className="h-9 w-20 rounded-full" />
          </div>
        }
      />
      {/* Inset like the Konsta Block the shelf renders in. */}
      <CardGridSkeleton className="my-8 px-4 sm:gap-5" />
    </ShellSkeleton>
  );
}

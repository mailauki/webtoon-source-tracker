import { ShellSkeleton } from "@/components/app-shell";
import NavToolbar from "@/components/nav-toolbar";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * The page opens on an empty field, so there is nothing to stand in for
 * results here — only the title, and the field and switches in its subnavbar.
 */
export default function SearchLoading() {
  return (
    <ShellSkeleton>
      <NavToolbar
        pageTitle="Search"
        subnavbar={
          <div className="mt-12 flex w-full flex-col gap-2">
            <Skeleton className="h-9 w-full rounded-full" />
            <div className="flex items-center justify-between gap-4">
              <Skeleton className="h-8 w-full max-w-xs rounded-full" />
              <Skeleton className="h-8 w-36 rounded-full" />
            </div>
          </div>
        }
      />
    </ShellSkeleton>
  );
}

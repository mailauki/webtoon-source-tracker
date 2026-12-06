import { ShellSkeleton } from "@/components/app-shell";
import NavToolbar from "@/components/nav-toolbar";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * The page opens on an empty field, so there is nothing to stand in for
 * results here — only the title, the field and the switches under it.
 */
export default function SearchLoading() {
  return (
    <ShellSkeleton>
      <NavToolbar pageTitle="Search" />
      <div className="grid gap-4">
        <div className="grid gap-2 py-2">
          <Skeleton className="h-11 w-full rounded-[10px]" />
          <div className="flex items-center justify-between gap-4">
            <Skeleton className="h-11 w-52 rounded-[10px]" />
            <Skeleton className="h-[31px] w-36 rounded-full" />
          </div>
        </div>
      </div>
    </ShellSkeleton>
  );
}

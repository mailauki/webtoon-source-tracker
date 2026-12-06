import { ShellSkeleton } from "@/components/app-shell";
import NavToolbar from "@/components/nav-toolbar";
import { Skeleton } from "@/components/ui/skeleton";

export default function SettingsLoading() {
  return (
    <ShellSkeleton>
      <NavToolbar pageTitle="Settings" />
      <div className="mx-auto grid w-full max-w-3xl gap-6">
        {Array.from({ length: 4 }).map((_, i) => (
          <section key={i} className="grid gap-2">
            <Skeleton className="h-6 w-32" />
            <Skeleton className="h-28 w-full rounded-2xl" />
          </section>
        ))}
      </div>
    </ShellSkeleton>
  );
}

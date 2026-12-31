import { ShellSkeleton } from "@/components/app-shell";
import NavToolbar from "@/components/nav-toolbar";
import { Skeleton } from "@/components/ui/skeleton";

/** Inset Konsta sections: a block title over a rounded list of rows. */
const SECTIONS = [3, 2, 4, 2, 3, 6];

export default function SettingsLoading() {
  return (
    <ShellSkeleton>
      <NavToolbar pageTitle="Settings" />
      <div className="mx-auto w-full max-w-3xl">
        {SECTIONS.map((rows, i) => (
          <section key={i} className="mt-8 grid gap-2">
            <Skeleton className="mx-8 h-4 w-28" />
            <div className="mx-4 divide-y divide-border overflow-hidden rounded-2xl bg-card">
              {Array.from({ length: rows }).map((_, row) => (
                <div key={row} className="flex items-center justify-between gap-4 px-4 py-3">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-4 w-20" />
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </ShellSkeleton>
  );
}

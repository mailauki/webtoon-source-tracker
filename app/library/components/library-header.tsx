import { SyncButton } from "@/components/sync-button";

export const TITLE_CLASS = "px-1 text-[34px] font-bold leading-[41px]";

/** The title, the whole shelf's count, and the refresh button. */
export function LibraryHeader({
  count,
  linkedLabel,
  lastSyncedLabel,
  stale,
  dueAt,
}: {
  count: number;
  linkedLabel: string;
  lastSyncedLabel: string;
  stale: boolean;
  dueAt: React.ComponentProps<typeof SyncButton>["dueAt"];
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
      <div className="grid gap-0.5">
        <h1 className={TITLE_CLASS}>Library</h1>
        {/* The whole shelf, deliberately — this is a standing fact
            about the library, not a running count of what the filters
            have left. The filter sheet's button shows that. */}
        <p className="px-1 text-[15px] leading-5 text-muted-foreground">
          {count} series · {linkedLabel}
        </p>
      </div>

      <SyncButton
        lastSyncedLabel={lastSyncedLabel}
        stale={stale}
        dueAt={dueAt}
      />
    </div>
  );
}

import { BookOpen } from "lucide-react";

/** The design's empty state: an icon in a circle, a title, a line, actions. */
export function EmptyState({
  title,
  body,
  actions,
  note,
}: {
  title: string;
  body: string;
  actions?: React.ReactNode;
  note?: string;
}) {
  return (
    <div className="flex min-h-[50vh] items-center justify-center py-8">
      <div className="flex w-full max-w-[360px] flex-col items-center gap-5 text-center">
        <div className="flex size-24 items-center justify-center rounded-full bg-secondary text-muted-foreground">
          <BookOpen aria-hidden className="size-12" strokeWidth={1.6} />
        </div>
        <div className="grid gap-1.5">
          <p className="text-[22px] font-bold leading-7">{title}</p>
          <p className="text-[17px] leading-[22px] text-pretty text-muted-foreground">{body}</p>
        </div>
        {actions ? <div className="grid w-full gap-2">{actions}</div> : null}
        {note ? (
          <p className="text-[13px] leading-[18px] text-muted-foreground">{note}</p>
        ) : null}
      </div>
    </div>
  );
}

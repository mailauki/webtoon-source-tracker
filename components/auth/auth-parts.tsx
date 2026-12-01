import { cn } from "@/lib/utils";

/**
 * The signed-out design's header: an icon in a grey circle, the title, and a
 * line under it. Every auth page opens with one, so the four read as one flow.
 */
export function AuthHeader({
  icon: Icon,
  title,
  children,
}: {
  icon: React.ComponentType<{ className?: string; strokeWidth?: number; "aria-hidden"?: boolean }>;
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-5 text-center">
      <div className="grid size-24 place-items-center rounded-full bg-secondary text-muted-foreground">
        <Icon aria-hidden className="size-12" strokeWidth={1.6} />
      </div>
      <div className="grid gap-1.5">
        <h1 className="text-[22px] font-bold leading-7">{title}</h1>
        {children ? (
          <p className="text-[17px] leading-[22px] text-pretty text-muted-foreground">
            {children}
          </p>
        ) : null}
      </div>
    </div>
  );
}

/** Fields as one inset group, with an optional grey footnote under it. */
export function FieldGroup({
  children,
  hint,
}: {
  children: React.ReactNode;
  hint?: React.ReactNode;
}) {
  return (
    <div className="grid gap-1.5">
      <div className="divide-y divide-border overflow-hidden rounded-2xl bg-card">
        {children}
      </div>
      {hint ? (
        <p className="px-4 text-[13px] leading-[18px] text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}

/**
 * One labelled field as an iOS form row: the label at the leading edge, the
 * input filling the rest. The label stays visible and tied to the input, so
 * it is the field's accessible name rather than a placeholder that vanishes.
 */
export function TextField({
  id,
  label,
  className,
  ...props
}: { id: string; label: string } & React.ComponentPropsWithoutRef<"input">) {
  return (
    <div className="flex min-h-11 items-center gap-3 px-4 focus-within:bg-muted/40">
      <label htmlFor={id} className="w-24 shrink-0 text-[17px] leading-[22px]">
        {label}
      </label>
      <input
        id={id}
        className={cn(
          "min-w-0 flex-1 bg-transparent py-3 text-[17px] leading-[22px] outline-none placeholder:text-muted-foreground",
          className,
        )}
        {...props}
      />
    </div>
  );
}

/** A form's error line, under its fields. */
export function FormError({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" className="px-4 text-[15px] leading-5 text-destructive">
      {children}
    </p>
  );
}

/** What a form says once it has done its job: "check your email". */
export function FormDone({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-2xl bg-card px-4 py-3 text-[15px] leading-5">{children}</div>
  );
}

/** The 44px, full-width button the design uses for every auth action. */
export const authButtonClass = "h-11 w-full rounded-[10px] text-[17px]";

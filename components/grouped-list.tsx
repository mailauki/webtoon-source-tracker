import Link from "next/link";
import { ChevronLeft } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * The design's inset-grouped list, as plain markup: a titled section, a
 * rounded card that holds rows, and the row itself. Server-safe, so both the
 * entry page and its client editors can use it — which is why this is not
 * built on Konsta: its components read React context, so they can't render
 * in a server component (Settings uses Konsta's lists in its client body).
 */
export function Section({
  title,
  description,
  action,
  footer,
  id,
  children,
  className,
}: {
  title: string;
  /** The grey footnote under the group, for anything longer than a line. */
  footer?: React.ReactNode;
  description?: React.ReactNode;
  /** Sits at the trailing end of the title line. */
  action?: React.ReactNode;
  id?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section id={id} className={cn("grid gap-2", className)}>
      <div className="flex items-end justify-between gap-3 px-1">
        <div className="grid gap-0.5">
          <h2 className="text-xl font-semibold leading-[25px]">{title}</h2>
          {description ? (
            <p className="text-[13px] leading-[18px] text-muted-foreground">
              {description}
            </p>
          ) : null}
        </div>
        {action}
      </div>
      {children}
      {footer ? (
        <div className="grid gap-1 px-1 text-[13px] leading-[18px] text-muted-foreground">
          {footer}
        </div>
      ) : null}
    </section>
  );
}

export function Group({
  as: Tag = "div",
  className,
  children,
}: {
  as?: "div" | "ul";
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Tag
      className={cn(
        "divide-y divide-border overflow-hidden rounded-2xl bg-card",
        className,
      )}
    >
      {children}
    </Tag>
  );
}

/** One row's layout: the class, for rows that are a button, link or `li`. */
export const rowClass =
  "flex min-h-11 w-full items-center gap-3 px-4 py-3 text-left text-[17px] leading-[22px]";

/** A full-width action row: tint text, or red for `destructive`. */
export const actionRowClass = (destructive = false) =>
  cn(
    rowClass,
    "transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40",
    destructive ? "text-destructive" : "text-primary",
  );

/**
 * The iOS switch, as a toggle button (`aria-pressed`) rather than a checkbox,
 * so it can drive a save directly instead of sitting in a form.
 */
export function Switch({
  on,
  label,
  className,
  ...props
}: { on: boolean; label: string } & Omit<
  React.ComponentPropsWithoutRef<"button">,
  "aria-pressed"
>) {
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={label}
      className={cn(
        "relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card disabled:opacity-50",
        on ? "bg-[#34c759] dark:bg-[#30d158]" : "bg-secondary ring-1 ring-inset ring-border",
        className,
      )}
      {...props}
    >
      <span
        aria-hidden
        className={cn(
          "absolute left-0.5 top-0.5 size-[27px] rounded-full bg-white shadow-[0_2px_4px_rgba(0,0,0,0.25)] transition-transform",
          on && "translate-x-5",
        )}
      />
    </button>
  );
}

/** A text-only action in the tint: "Connect", "Disconnect", "Done". */
export const textButtonClass =
  "inline-flex min-h-11 items-center gap-1.5 rounded-lg px-1 text-[17px] text-primary transition-opacity hover:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40";

export function Row({
  title,
  subtitle,
  trailing,
  className,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  trailing?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn(rowClass, className)}>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="font-semibold">{title}</span>
        {subtitle ? (
          <span className="text-[13px] leading-[18px] text-muted-foreground">
            {subtitle}
          </span>
        ) : null}
      </div>
      {trailing !== undefined ? (
        <span className="min-w-0 shrink text-right text-[15px] text-muted-foreground">
          {trailing}
        </span>
      ) : null}
    </div>
  );
}

/**
 * The page's large title, with an optional line under it. `as` lets a page
 * whose title is not its top heading keep the outline right.
 */
export function LargeTitle({
  title,
  subtitle,
  children,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  /** Extra lines under the subtitle, such as a count. */
  children?: React.ReactNode;
}) {
  return (
    <div className="grid gap-1 px-1">
      <h1 className="text-[34px] font-bold leading-[41px] text-balance">{title}</h1>
      {subtitle ? (
        <p className="text-[15px] leading-5 text-muted-foreground">{subtitle}</p>
      ) : null}
      {children}
    </div>
  );
}

/** "‹ Library": the tint back link a pushed page carries in its sticky row. */
export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-11 items-center gap-0.5 rounded-full bg-background/80 pr-3 text-[17px] text-primary backdrop-blur focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <ChevronLeft aria-hidden className="size-6" />
      {label}
    </Link>
  );
}

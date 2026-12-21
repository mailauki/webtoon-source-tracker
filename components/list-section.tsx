import type { ReactNode } from "react";
import NextLink from "next/link";
import { BlockFooter, BlockHeader, BlockTitle } from "konsta/react";

import { cn } from "@/lib/utils";

// Konsta types linkComponent as a tag name, but renders any component there;
// next/link keeps these rows on client-side navigation.
export const nextLink = NextLink as unknown as "a";

/**
 * A titled inset group with its grey footnote, in Konsta's iOS spacing.
 *
 * Konsta reads React context, so this only renders inside client components:
 * Settings and the entry page both build their sections as client components.
 */
export function Section({
  title,
  description,
  footer,
  action,
  id,
  children,
}: {
  title: ReactNode;
  description?: ReactNode;
  footer?: ReactNode;
  /** Sits at the trailing end of the title line, such as a refresh button. */
  action?: ReactNode;
  id?: string;
  children?: ReactNode;
}) {
  return (
    // Relative so the action is placed against this section, not whatever
    // positioned ancestor the page happens to have; z-0 so the action's
    // stacking stays inside the section rather than over a sticky navbar.
    <section id={id} className={cn("relative z-0", id && "scroll-mt-24")}>
      <BlockTitle component="h2">{title}</BlockTitle>
      {action ? (
        <div className="k-block-header absolute right-10 shrink-0">{action}</div>
      ) : null}
      {description && <BlockHeader component="span">{description}</BlockHeader>}
      {children}
      {footer ? <BlockFooter inset>{footer}</BlockFooter> : null}
    </section>
  );
}

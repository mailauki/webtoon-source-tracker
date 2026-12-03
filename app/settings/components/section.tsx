import type { ReactNode } from "react";
import NextLink from "next/link";
import { BlockFooter, BlockHeader, BlockTitle } from "konsta/react";

// Konsta types linkComponent as a tag name, but renders any component there;
// next/link keeps these rows on client-side navigation.
export const nextLink = NextLink as unknown as "a";

/** A titled inset group with its grey footnote, in Konsta's iOS spacing. */
export function Section({
  title,
  description,
  footer,
  id,
  children,
}: {
  title: string;
  description?: ReactNode;
  footer?: ReactNode;
  id?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className={id ? "scroll-mt-24" : undefined}>
      <BlockTitle component="h2">{title}</BlockTitle>
      {description && <BlockHeader component="span">{description}</BlockHeader>}
      {children}
      {footer ? <BlockFooter inset>{footer}</BlockFooter> : null}
    </section>
  );
}

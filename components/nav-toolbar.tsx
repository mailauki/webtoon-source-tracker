"use client";

import Link from "next/link";
import { Navbar, NavbarBackLink } from "konsta/react";

/**
 * A page's navbar: a large title when there is one, the way back on a pushed
 * page, the page's own action on the right, and a row of controls under it.
 *
 * A page whose heading is more than a name (a collection with its badges, an
 * entry with its cover) leaves `pageTitle` out and keeps that heading in the
 * page; the bar then carries only the way back and the action.
 */
export default function NavToolbar({
  pageTitle,
  back,
  right,
  subnavbar,
}: {
  pageTitle?: string;
  back?: { href: string; label: string };
  right?: React.ReactNode;
  subnavbar?: React.ReactNode;
}) {
  return (
    <Navbar
      large={!!pageTitle}
      title={pageTitle}
      left={
        back ? (
          <NavbarBackLink component={Link} href={back.href} text={back.label} showText />
        ) : undefined
      }
      right={right}
      subnavbar={subnavbar}
      // Read by the floating header, which hides its logo where the way back
      // sits (see components/header.tsx).
      data-nav-back={back ? "" : undefined}
    />
  );
}

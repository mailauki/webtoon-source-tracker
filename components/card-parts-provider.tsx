"use client";

import { createContext, useContext } from "react";

import type { CardPart } from "@/lib/data/card-parts";

const HiddenCardParts = createContext<readonly CardPart[]>([]);

/**
 * Carries the hidden labels and buttons to every card on the page. Context
 * rather than a prop, because cards sit several components deep on each of
 * the library, search, discover and entry pages. AppShell provides it.
 */
export function CardPartsProvider({
  hidden,
  children,
}: {
  hidden: readonly CardPart[];
  children: React.ReactNode;
}) {
  return <HiddenCardParts value={hidden}>{children}</HiddenCardParts>;
}

/** Whether a card should draw this part. True outside a provider. */
export function useShowsCardPart(): (part: CardPart) => boolean {
  const hidden = useContext(HiddenCardParts);
  return (part) => !hidden.includes(part);
}

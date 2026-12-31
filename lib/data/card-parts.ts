/**
 * The labels and buttons on a title card that can be hidden from Settings.
 *
 * Stored as the list of hidden ones (`library_prefs.hidden_card_parts`), so a
 * part added here later shows until someone turns it off.
 */
export const CARD_PARTS = [
  "status",
  "source",
  "progress",
  "badges",
  "read",
  "actions",
] as const;

export type CardPart = (typeof CARD_PARTS)[number];

/** Parse the stored list, dropping any name this version does not know. */
export function resolveHiddenCardParts(
  saved: readonly string[] | null | undefined,
): CardPart[] {
  return CARD_PARTS.filter((part) => saved?.includes(part));
}

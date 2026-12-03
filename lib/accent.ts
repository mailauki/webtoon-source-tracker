/**
 * The accent colours Settings offers. Each sets the tint (`--primary` and
 * friends, see globals.css) through `data-accent` on <html>; blue is the
 * default the stylesheet already has.
 *
 * The light shades are Apple's system colours darkened to 4.5:1 on the grey
 * page background; the dark ones are Apple's dark-mode colours, which clear
 * 4.5:1 on dark cards as they are.
 */
export const ACCENTS = [
  { value: "blue", label: "Blue", swatch: "bg-[#0066cc] dark:bg-[#0a84ff]" },
  { value: "purple", label: "Purple", swatch: "bg-[#9c49c6] dark:bg-[#bf5af2]" },
  { value: "pink", label: "Pink", swatch: "bg-[#d42547] dark:bg-[#ff375f]" },
  { value: "red", label: "Red", swatch: "bg-[#d13027] dark:bg-[#ff453a]" },
  { value: "orange", label: "Orange", swatch: "bg-[#a25f00] dark:bg-[#ff9f0a]" },
  { value: "yellow", label: "Yellow", swatch: "bg-[#876c00] dark:bg-[#ffd60a]" },
  { value: "green", label: "Green", swatch: "bg-[#217f39] dark:bg-[#30d158]" },
] as const;

export type Accent = (typeof ACCENTS)[number]["value"];

export const DEFAULT_ACCENT: Accent = "blue";

/** Where this device keeps its accent, for the pre-paint script in the root layout. */
export const ACCENT_KEY = "accent";

export function isAccent(value: unknown): value is Accent {
  return ACCENTS.some((accent) => accent.value === value);
}

/** Shows an accent on this device and remembers it for the next page load. */
export function applyAccent(value: Accent) {
  const root = document.documentElement;
  if (value === DEFAULT_ACCENT) delete root.dataset.accent;
  else root.dataset.accent = value;
  try {
    localStorage.setItem(ACCENT_KEY, value);
  } catch {
    // Storage blocked: the accent still shows on this page.
  }
}

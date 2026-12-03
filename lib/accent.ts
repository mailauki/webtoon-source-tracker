/**
 * The accent colours Settings offers. Each sets the tint (`--primary` and
 * friends, see globals.css) through `data-accent` on <html>; blue is the
 * default the stylesheet already has.
 *
 * Each is Apple's system colour, darkened (light) or lightened (dark) only as
 * far as reading at 4.5:1 on the theme's grey fills (--secondary) needs, so
 * accent text and icons pass on every surface the app draws them on.
 */
export const ACCENTS = [
  { value: "blue", label: "Blue", swatch: "bg-[#0066cc] dark:bg-[#2b94ff]" },
  { value: "purple", label: "Purple", swatch: "bg-[#9445bc] dark:bg-[#c66bf3]" },
  { value: "pink", label: "Pink", swatch: "bg-[#ca2443] dark:bg-[#ff5476]" },
  { value: "red", label: "Red", swatch: "bg-[#c72e26] dark:bg-[#ff594f]" },
  { value: "orange", label: "Orange", swatch: "bg-[#9a5a00] dark:bg-[#ff9f0a]" },
  { value: "yellow", label: "Yellow", swatch: "bg-[#806600] dark:bg-[#ffd60a]" },
  { value: "green", label: "Green", swatch: "bg-[#1f7836] dark:bg-[#30d158]" },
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

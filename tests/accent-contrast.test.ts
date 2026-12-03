import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { ACCENTS } from "@/lib/accent";

// WCAG 2.2 relative luminance and contrast ratio.
function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const css = readFileSync("app/globals.css", "utf8");
/** A token's value in :root (light) or .dark. */
function token(block: ":root" | ".dark", name: string) {
  const start = css.indexOf(`\n${block} {`);
  const body = css.slice(start, css.indexOf("\n}", start));
  const value = body.match(new RegExp(`\\n  --${name}: (#[0-9a-f]{6});`))?.[1];
  if (!value) throw new Error(`--${name} not found in ${block}`);
  return value;
}

const themes = [
  {
    name: "light",
    tint: (swatch: string) => swatch.match(/^bg-\[(#[0-9a-f]{6})\]/)![1],
    css: (accent: string) => (accent === "blue" ? token(":root", "primary") : css.match(new RegExp(`data-accent="${accent}"\\] \\{ --tint-light: (#[0-9a-f]{6})`))![1]),
    // Every surface accent text or icons are drawn on, and the text drawn on the accent.
    surfaces: ["background", "card", "secondary", "muted", "accent"].map((n) => token(":root", n)),
    onTint: token(":root", "primary-foreground"),
  },
  {
    name: "dark",
    tint: (swatch: string) => swatch.match(/dark:bg-\[(#[0-9a-f]{6})\]/)![1],
    css: (accent: string) => (accent === "blue" ? token(".dark", "primary") : css.match(new RegExp(`data-accent="${accent}"\\] \\{ --tint-light: #[0-9a-f]{6}; --tint-dark: (#[0-9a-f]{6})`))![1]),
    surfaces: ["background", "card", "secondary", "muted", "accent"].map((n) => token(".dark", n)),
    onTint: token(".dark", "primary-foreground"),
  },
];

describe("accent colours", () => {
  for (const theme of themes) {
    for (const { value, swatch } of ACCENTS) {
      it(`${value} reads at 4.5:1 in the ${theme.name} theme`, () => {
        const tint = theme.css(value);
        // The Settings swatch shows the colour the stylesheet actually uses.
        expect(theme.tint(swatch)).toBe(tint);
        for (const surface of theme.surfaces) {
          expect(contrast(tint, surface), `${tint} on ${surface}`).toBeGreaterThanOrEqual(4.5);
        }
        expect(contrast(theme.onTint, tint), `${theme.onTint} on ${tint}`).toBeGreaterThanOrEqual(4.5);
      });
    }
  }
});

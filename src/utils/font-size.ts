import type { ClassToken } from "./classes.ts";

/** Tailwind's default font sizes in px. */
const TAILWIND_SIZES: Record<string, number> = {
  xs: 12,
  sm: 14,
  base: 16,
  lg: 18,
  xl: 20,
  "2xl": 24,
  "3xl": 30,
  "4xl": 36,
  "5xl": 48,
  "6xl": 60,
  "7xl": 72,
  "8xl": 96,
  "9xl": 128,
};

/** Min-width breakpoints and container queries: these don't apply at phone widths. */
const DEFAULT_BREAKPOINTS = ["sm", "md", "lg", "xl", "2xl"];
const MIN_WIDTH_VARIANT = /^(min-|@)/;
/** Variants that style something other than the field's text. */
const PSEUDO_ELEMENT = /^(placeholder|file|before|after|selection|marker|first-letter|first-line|backdrop)$/;

/**
 * A CSS length in px, for absolute units. `null` when unknown (`em`, `%`, `var()`, `calc()`, keywords).
 * `rem` assumes a 16px root.
 */
export function cssLengthToPx(value: string | number): number | null {
  if (typeof value === "number") return value;
  const match = /^\s*(-?\d*\.?\d+)(px|rem|pt)?\s*$/.exec(value);
  if (!match) return null;
  const number = Number(match[1]);
  switch (match[2]) {
    case "rem":
      return number * 16;
    case "pt":
      return (number * 4) / 3;
    case "px":
      return number;
    default:
      // Unitless: React adds `px` for font-size.
      return number;
  }
}

/** Font size from the `font` shorthand (`600 14px/1.5 Inter`). */
export function fontShorthandSize(value: string): number | null {
  const match = /(?:^|\s)(\d*\.?\d+(?:px|rem|pt))(?:\/\S+)?(?=\s|$)/.exec(value);
  return match ? cssLengthToPx(match[1] as string) : null;
}

/**
 * Font size of a Tailwind utility in px. `undefined` when the utility isn't a font size
 * (colors, alignment), `null` when it is one but the size is unknown (`text-(--size)`).
 */
export function tailwindFontSize(utility: string, custom: Record<string, number> = {}): number | null | undefined {
  if (!utility.startsWith("text-")) return undefined;
  const value = utility.slice(5).replace(/\/[^/\]]+$/, ""); // `text-sm/6` to `sm`
  if (value in custom) return custom[value] as number;
  if (value in TAILWIND_SIZES) return TAILWIND_SIZES[value] as number;
  const arbitrary = /^\[(?:length:)?([^\]]+)\]$/.exec(value);
  if (arbitrary) {
    const px = cssLengthToPx(arbitrary[1] as string);
    if (px !== null) return px;
    return /^(length:|clamp|calc|min\(|max\()/.test(arbitrary[1] as string) ? null : undefined;
  }
  if (value.startsWith("(length:")) return null;
  return undefined;
}

export interface MobileSize {
  px: number;
  token: ClassToken;
}

/**
 * Font size a list of classes gives at phone width, from the most specific class:
 * `max-*:` beats unprefixed. `md:text-sm` is ignored, `placeholder:text-sm` too.
 * State variants (`focus:`, `disabled:`) apply on phones and count.
 */
export function mobileFontSize(
  tokens: ClassToken[],
  custom: Record<string, number> = {},
  breakpoints: string[] = DEFAULT_BREAKPOINTS,
): MobileSize | null {
  let base: MobileSize | null = null;
  let max: MobileSize | null = null;
  let smallest: MobileSize | null = null;
  for (const token of tokens) {
    const px = tailwindFontSize(token.utility, custom);
    if (px === undefined) continue;
    if (token.variants.some((variant) => breakpoints.includes(variant) || MIN_WIDTH_VARIANT.test(variant))) continue;
    if (token.variants.some((variant) => PSEUDO_ELEMENT.test(variant))) continue;
    if (px === null) {
      // Unknown size wins: don't guess.
      if (token.variants.length === 0) base = null;
      continue;
    }
    const size = { px, token };
    if (token.variants.some((variant) => variant.startsWith("max-"))) max = size;
    else if (token.variants.length === 0) base = size;
    // A state (focus:, disabled:) that shrinks the text still zooms while it applies.
    else if (!smallest || px < smallest.px) smallest = size;
  }
  const resolved = max ?? base;
  if (smallest && (!resolved || smallest.px < resolved.px)) return smallest;
  return resolved;
}

import { cssLengthToPx } from "./font-size.ts";

/**
 * Blur radius limits. `filter: blur()` and `backdrop-filter: blur()` cost more the larger the radius,
 * especially in Safari and over large areas. Shared by the Oxlint rule and Stylelint.
 */

export type BlurKind = "filter" | "backdrop";

export const DEFAULT_BLUR_LIMITS: Record<BlurKind, number> = { filter: 20, backdrop: 20 };

export const BLUR_LABELS: Record<BlurKind, string> = { filter: "blur", backdrop: "backdrop blur" };

/** Tailwind v4 blur scale in px. `blur` without a name is 8. */
export const TAILWIND_BLURS: Record<string, number> = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, "2xl": 40, "3xl": 64 };

/** `blur-xl` to `{ kind: "filter", px: 24 }`, `backdrop-blur-[30px]` to backdrop 30, `blur-(--x)` to px `null`. */
export function blurClass(utility: string, scale: Record<string, number>): { kind: BlurKind; px: number | null; prefix: string } | null {
  const match = /^(backdrop-)?blur(?:-(.+))?$/.exec(utility);
  if (!match) return null;
  const kind: BlurKind = match[1] ? "backdrop" : "filter";
  const prefix = match[1] ? "backdrop-blur" : "blur";
  const value = match[2];
  if (value === undefined) return { kind, px: scale.DEFAULT ?? 8, prefix };
  if (value === "none") return { kind, px: 0, prefix };
  if (value in scale) return { kind, px: scale[value] as number, prefix };
  if (value.startsWith("[") && value.endsWith("]")) return { kind, px: cssLengthToPx(value.slice(1, -1)), prefix };
  return { kind, px: null, prefix };
}

/** CSS property (camelCase or kebab) to kind, for `filter` / `backdrop-filter` / `-webkit-backdrop-filter`. */
export function blurKindOfProperty(property: string): BlurKind | null {
  const normalized = property.replace(/^-?webkit-?/i, "").toLowerCase().replace(/-/g, "");
  if (normalized === "filter") return "filter";
  if (normalized === "backdropfilter") return "backdrop";
  return null;
}

/** `blur(...)` calls in a filter value with their px: `"blur(24px) saturate(1.8)"` to `[{ raw: "blur(24px)", px: 24 }]`. */
export function blursInValue(value: string): { raw: string; px: number; length: string }[] {
  const out: { raw: string; px: number; length: string }[] = [];
  for (const match of value.matchAll(/blur\(\s*([^)]*?)\s*\)/gi)) {
    const px = cssLengthToPx(match[1] as string);
    if (px !== null) out.push({ raw: match[0], px, length: match[1] as string });
  }
  return out;
}

/** Largest named step at or under `limit`: 20 to `lg` (16). */
export function largestStepWithin(limit: number, scale: Record<string, number>): string | null {
  const fitting = Object.entries(scale).filter(([name, px]) => name !== "DEFAULT" && px <= limit && px > 0);
  return fitting.toSorted((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

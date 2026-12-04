import type { ClassToken } from "./classes.ts";
import { cssLengthToPx } from "./font-size.ts";

/**
 * Concentric corners: a rounded element inside a rounded, padded parent looks right when
 * `inner radius = outer radius − padding − border`. Shared by the Oxlint rule and Stylelint.
 */

/** Tailwind v4 radius scale in px (`rounded-lg` = 8). `rounded` without a name is 4. */
export const TAILWIND_RADII: Record<string, number> = { xs: 2, sm: 4, md: 6, lg: 8, xl: 12, "2xl": 16, "3xl": 24, "4xl": 32 };

const CORNERS = new Set(["t", "r", "b", "l", "s", "e", "tl", "tr", "br", "bl", "ss", "se", "es", "ee"]);

export interface Scales {
  /** px per spacing step (`p-1`). */
  spacing: number;
  /** Radius name to px. */
  radii: Record<string, number>;
}

/** A parsed `rounded-*` class: corner (`t`, `tl`, … or `null` for all) and px (`Infinity` for `full`, `null` when unknown). */
export interface RadiusClass {
  corner: string | null;
  px: number | null;
}

/** `rounded-lg` to `{ corner: null, px: 8 }`, `rounded-t-[10px]` to `{ corner: "t", px: 10 }`, `rounded-(--r)` to px `null`. */
export function parseRadiusClass(utility: string, scales: Scales): RadiusClass | null {
  const match = /^rounded(?:-(.+))?$/.exec(utility);
  if (!match) return null;
  let rest = match[1] ?? "";
  let corner: string | null = null;
  const dash = rest.indexOf("-");
  const head = dash === -1 ? rest : rest.slice(0, dash);
  if (CORNERS.has(head)) {
    corner = head;
    rest = dash === -1 ? "" : rest.slice(dash + 1);
  }
  if (rest === "") return { corner, px: scales.radii.DEFAULT ?? 4 };
  if (rest === "none") return { corner, px: 0 };
  if (rest === "full") return { corner, px: Number.POSITIVE_INFINITY };
  if (rest in scales.radii) return { corner, px: scales.radii[rest] as number };
  if (rest.startsWith("[") && rest.endsWith("]")) return { corner, px: cssLengthToPx(rest.slice(1, -1)) };
  return { corner, px: null };
}

/** `4` to 16, `px` to 1, `[6px]` to 6, `(--x)` to `null`. */
export function spacingToPx(value: string, scales: Scales): number | null {
  if (value === "px") return 1;
  if (/^\d+(\.\d+)?$/.test(value)) return Number(value) * scales.spacing;
  if (value.startsWith("[") && value.endsWith("]")) return cssLengthToPx(value.slice(1, -1));
  return null;
}

/** What a box contributes to its children's corners. `null` fields are unknown. */
export interface Box {
  /** Radius on all four corners. */
  radius: number | null;
  padding: { top: number | null; right: number | null; bottom: number | null; left: number | null };
  border: number | null;
  borderSource: string | null;
}

export const emptyBox = (): Box => ({
  radius: null,
  padding: { top: null, right: null, bottom: null, left: null },
  border: null,
  borderSource: null,
});

const PADDING_SIDES: Record<string, (keyof Box["padding"])[]> = {
  p: ["top", "right", "bottom", "left"],
  px: ["left", "right"],
  py: ["top", "bottom"],
  pt: ["top"],
  pr: ["right"],
  pb: ["bottom"],
  pl: ["left"],
  ps: ["left"],
  pe: ["right"],
};

/** Apply base classes (no variants) to a box, last one wins. */
export function applyClasses(box: Box, tokens: ClassToken[], scales: Scales): Box {
  for (const token of tokens) {
    if (token.variants.length > 0 || token.negative) continue;
    const radius = parseRadiusClass(token.utility, scales);
    if (radius) {
      if (radius.corner === null) {
        box.radius = radius.px;
      }
      continue;
    }
    const padding = /^(p|px|py|pt|pr|pb|pl|ps|pe)-(.+)$/.exec(token.utility);
    if (padding) {
      const px = spacingToPx(padding[2] as string, scales);
      for (const side of PADDING_SIDES[padding[1] as string] as (keyof Box["padding"])[]) box.padding[side] = px;
      continue;
    }
    const border = /^border(?:-(\d+|\[[^\]]+\]))?$/.exec(token.utility);
    if (border) {
      const value = border[1];
      box.border = value === undefined ? 1 : value.startsWith("[") ? cssLengthToPx(value.slice(1, -1)) : Number(value);
      box.borderSource = token.raw;
    }
  }
  return box;
}

/** CSS lengths of a shorthand (`"4px 8px"` to `[4, 8]`), `null` when any part is unknown. */
function lengths(value: string | number): number[] | null {
  if (typeof value === "number") return [value];
  const parts = value.trim().split(/\s+/).map((part) => cssLengthToPx(part));
  return parts.every((part) => part !== null) ? (parts as number[]) : null;
}

/** Apply one declaration (camelCase property; numbers are px as in React styles). */
export function applyDeclaration(box: Box, property: string, value: string | number, source: string): Box {
  const set = (sides: (keyof Box["padding"])[], px: number | null) => {
    for (const side of sides) box.padding[side] = px;
  };
  switch (property) {
    case "borderRadius": {
      const values = lengths(value);
      box.radius = values && values.every((v) => v === values[0]) ? (values[0] as number) : null;
      return box;
    }
    case "borderWidth": {
      const values = lengths(value);
      box.border = values && values.every((v) => v === values[0]) ? (values[0] as number) : null;
      box.borderSource = source;
      return box;
    }
    case "border": {
      const width = typeof value === "number" ? value : cssLengthToPx(value.trim().split(/\s+/)[0] as string);
      box.border = width;
      box.borderSource = source;
      return box;
    }
    case "padding": {
      const values = lengths(value);
      const [top, right = top, bottom = top, left = right] = values ?? [null];
      box.padding = { top: top ?? null, right: right ?? null, bottom: bottom ?? null, left: left ?? null };
      break;
    }
    case "paddingBlock": {
      const [start, end = start] = lengths(value) ?? [null];
      box.padding.top = start ?? null;
      box.padding.bottom = end ?? null;
      break;
    }
    case "paddingInline": {
      const [start, end = start] = lengths(value) ?? [null];
      box.padding.left = start ?? null;
      box.padding.right = end ?? null;
      break;
    }
    case "paddingTop":
    case "paddingBlockStart":
      set(["top"], lengths(value)?.[0] ?? null);
      break;
    case "paddingBottom":
    case "paddingBlockEnd":
      set(["bottom"], lengths(value)?.[0] ?? null);
      break;
    case "paddingLeft":
    case "paddingInlineStart":
      set(["left"], lengths(value)?.[0] ?? null);
      break;
    case "paddingRight":
    case "paddingInlineEnd":
      set(["right"], lengths(value)?.[0] ?? null);
      break;
    default:
      return box;
  }
  return box;
}

/** The inset between the parent's outer corner and its children: equal padding on every side plus the border. */
export function insetOf(box: Box): number | null {
  const { top, right, bottom, left } = box.padding;
  if (top === null || top !== right || top !== bottom || top !== left) return null;
  if (box.border === null && box.borderSource !== null) return null;
  return top + (box.border ?? 0);
}

export interface ConcentricCheck {
  outer: number;
  inset: number;
  expected: number;
  /** Radius values that pass: the exact value, or the nearest scale step when the exact value isn't on the scale. */
  accepted: number[];
  /** Scale name for the best accepted value, if it has one. */
  name: string | null;
}

/**
 * What a child's radius should be inside `box`, or `null` when the rule doesn't apply:
 * no (finite) radius, uneven or unknown padding, or an inset of 0 or at least the radius (nothing to match).
 */
export function concentricCheck(box: Box, scales: Scales): ConcentricCheck | null {
  if (box.radius === null || !Number.isFinite(box.radius) || box.radius <= 0) return null;
  const inset = insetOf(box);
  if (inset === null || inset <= 0 || inset >= box.radius) return null;
  const expected = box.radius - inset;
  const entries = Object.entries(scales.radii).filter(([name]) => name !== "DEFAULT");
  const exact = entries.find(([, px]) => px === expected);
  if (exact) return { outer: box.radius, inset, expected, accepted: [expected], name: exact[0] };
  const distance = Math.min(...entries.map(([, px]) => Math.abs(px - expected)));
  // A scale step only stands in for the exact value when it's within 2px.
  const nearest = distance <= 2 ? entries.filter(([, px]) => Math.abs(px - expected) === distance).toSorted((a, b) => a[1] - b[1]) : [];
  return {
    outer: box.radius,
    inset,
    expected,
    accepted: [expected, ...nearest.map(([, px]) => px)],
    // Ties round down: a slightly tighter inner corner reads as concentric, a looser one bulges.
    name: nearest[0]?.[0] ?? null,
  };
}

export const formatPx = (px: number) => `${Number.isInteger(px) ? px : Number(px.toFixed(2))}px`;

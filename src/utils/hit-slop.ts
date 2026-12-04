import type { ClassToken } from "./classes.ts";
import { cssLengthToPx } from "./font-size.ts";
import { kebabName } from "./durations.ts";
import { spacingToPx } from "./radius.ts";

/**
 * Hit slop: a small interactive element keeps its visible size, and an absolutely positioned
 * `::after` (or `::before`) with a negative inset grows the area that catches the pointer.
 * Shared by the Oxlint rule and Stylelint.
 */

/** WCAG 2.5.8 (Target Size, Minimum): 24×24 CSS px. */
export const DEFAULT_MIN_SIZE = 24;

export const INTERACTIVE_ROLES = new Set([
  "button", "link", "checkbox", "radio", "switch", "slider", "tab", "menuitem", "menuitemcheckbox", "menuitemradio", "option", "spinbutton", "scrollbar",
]);

/** Component and class names of controls: `IconButton`, `Slider.Thumb`, `Dialog.Close`, `.color-knob`. */
const INTERACTIVE_WORDS = /(^|-)(button|btn|link|trigger|toggle|switch|checkbox|radio|thumb|knob|handle|close|dismiss|clear|stepper)(-|$)/;

export function isInteractiveName(name: string): boolean {
  return INTERACTIVE_WORDS.test(kebabName(name));
}

export type PseudoName = "after" | "before";

export interface Pseudo {
  /** Any class / declaration targets it, so the other pseudo-element is the one to use for a fix. */
  used: boolean;
  absolute: boolean;
  /** `pointer-events: none`: decoration that can't catch the pointer. */
  passThrough: boolean;
  /** Signed px: `-inset-2` to -8. */
  top: number | null;
  right: number | null;
  bottom: number | null;
  left: number | null;
  width: number | null;
  height: number | null;
  source: string[];
}

export interface Target {
  width: number | null;
  height: number | null;
  positioned: boolean;
  pseudos: Record<PseudoName, Pseudo>;
  /** Hit area classes (`hitAreaClasses`) seen so far, once per class; they take a pseudo-element once everything else is applied. */
  hitAreaClasses: { name: string; px: number; source: string }[];
}

const emptyPseudo = (): Pseudo => ({ used: false, absolute: false, passThrough: false, top: null, right: null, bottom: null, left: null, width: null, height: null, source: [] });

export const emptyTarget = (): Target => ({ width: null, height: null, positioned: false, pseudos: { after: emptyPseudo(), before: emptyPseudo() }, hitAreaClasses: [] });

const POSITIONED = new Set(["relative", "absolute", "fixed", "sticky"]);
const INSET_SIDES: Record<string, ("top" | "right" | "bottom" | "left")[]> = {
  inset: ["top", "right", "bottom", "left"],
  "inset-x": ["left", "right"],
  "inset-y": ["top", "bottom"],
  top: ["top"],
  right: ["right"],
  bottom: ["bottom"],
  left: ["left"],
  start: ["left"],
  end: ["right"],
};

/** `size-4`, `w-[12px]`, `-inset-2` to signed px. */
function spacingValue(token: ClassToken, value: string, spacing: number): number | null {
  const px = spacingToPx(value, { spacing, radii: {} });
  if (px === null) return null;
  return token.negative ? -px : px;
}

/**
 * Place the hit area classes `applyClasses` collected, once every class and rule is in; `hitArea` and `freePseudo` call it.
 * A custom utility grows the hit area by `px` on each side, like Tailwind v4's
 * `@utility touch-hitbox { position: relative; &::after { position: absolute; inset: -8px } }`. It takes the free
 * pseudo-element, or a fresh `::after` (nothing left over) if both are taken. `applyClasses` already positioned the
 * element, in cascade order.
 */
export function settleHitAreaClasses(target: Target): Target {
  for (const { px, source } of target.hitAreaClasses.splice(0)) {
    const name = freePseudo(target) ?? "after";
    target.pseudos[name] = { ...emptyPseudo(), used: true, absolute: true, top: -px, right: -px, bottom: -px, left: -px, source: [source] };
  }
  return target;
}

/** Apply classes: base sizes and position, `after:` / `before:` utilities, and custom hit area classes (class to px per side). */
export function applyClasses(target: Target, tokens: ClassToken[], spacing: number, hitAreaClasses: Record<string, number> = {}): Target {
  for (const token of tokens) {
    const variant = token.variants.length === 1 ? token.variants[0] : token.variants.length === 0 ? null : undefined;
    if (variant === undefined) {
      // `hover:after:…`, `md:size-4`: note the pseudo as used, otherwise ignore.
      const pseudo = token.variants.find((v): v is PseudoName => v === "after" || v === "before");
      if (pseudo) target.pseudos[pseudo].used = true;
      continue;
    }
    const sized = /^(size|w|h)-(.+)$/.exec(token.utility);
    if (variant === null) {
      if (POSITIONED.has(token.utility)) target.positioned = true;
      else if (token.utility === "static") target.positioned = false;
      const slop = Object.hasOwn(hitAreaClasses, token.utility) && !token.negative ? hitAreaClasses[token.utility] : undefined;
      if (slop !== undefined) {
        // Positions the element now; takes a pseudo-element in `settleHitAreaClasses`, so class and rule order don't matter.
        target.positioned = true;
        // A class applies once, however often it repeats: a second `touch-hitbox` doesn't take another pseudo-element.
        if (!target.hitAreaClasses.some((entry) => entry.name === token.utility)) target.hitAreaClasses.push({ name: token.utility, px: slop, source: token.raw });
      }
      if (sized && !token.negative) {
        const px = spacingValue(token, sized[2] as string, spacing);
        if (sized[1] !== "h") target.width = px;
        if (sized[1] !== "w") target.height = px;
      }
      continue;
    }
    if (variant !== "after" && variant !== "before") continue;
    const pseudo = target.pseudos[variant];
    pseudo.used = true;
    if (token.utility === "absolute" || token.utility === "fixed" || token.utility === "static" || token.utility === "relative" || token.utility === "sticky") {
      pseudo.absolute = token.utility === "absolute" || token.utility === "fixed";
      pseudo.source.push(token.raw);
      continue;
    }
    if (token.utility === "pointer-events-none" || token.utility === "pointer-events-auto") {
      pseudo.passThrough = token.utility === "pointer-events-none";
      pseudo.source.push(token.raw);
      continue;
    }
    if (sized) {
      const px = spacingValue(token, sized[2] as string, spacing);
      if (sized[1] !== "h") pseudo.width = px;
      if (sized[1] !== "w") pseudo.height = px;
      pseudo.source.push(token.raw);
      continue;
    }
    const inset = /^(inset-x|inset-y|inset|top|right|bottom|left|start|end)-(.+)$/.exec(token.utility);
    if (inset) {
      const px = spacingValue(token, inset[2] as string, spacing);
      for (const side of INSET_SIDES[inset[1] as string] ?? []) pseudo[side] = px;
      pseudo.source.push(token.raw);
    }
  }
  return target;
}

const px = (value: string | number): number | null => (typeof value === "number" ? value : cssLengthToPx(value));

/** Apply one declaration to the element (`pseudo` unset) or to its pseudo-element. Numbers are px. */
export function applyDeclaration(target: Target, property: string, value: string | number, pseudo?: PseudoName): Target {
  if (!pseudo) {
    if (property === "width" || property === "inlineSize") target.width = px(value);
    if (property === "height" || property === "blockSize") target.height = px(value);
    const position = String(value).trim();
    if (property === "position" && (POSITIONED.has(position) || position === "static")) target.positioned = position !== "static";
    return target;
  }
  const element = target.pseudos[pseudo];
  element.used = true;
  element.source.push(`${property}: ${value}`);
  switch (property) {
    case "position":
      // Known positions only: `var(--position)` leaves it as it was.
      if (/^(absolute|fixed|relative|sticky|static)$/.test(String(value).trim())) element.absolute = /^(absolute|fixed)$/.test(String(value).trim());
      break;
    case "pointerEvents":
      element.passThrough = String(value).trim() === "none";
      break;
    case "width":
    case "inlineSize":
      element.width = px(value);
      break;
    case "height":
    case "blockSize":
      element.height = px(value);
      break;
    case "inset": {
      const values = typeof value === "number" ? [value] : value.trim().split(/\s+/).map((part) => cssLengthToPx(part));
      const [top = null, right = top, bottom = top, left = right] = values;
      Object.assign(element, { top, right, bottom, left });
      break;
    }
    case "insetBlock":
      element.top = element.bottom = px(value);
      break;
    case "insetInline":
      element.left = element.right = px(value);
      break;
    case "top":
    case "right":
    case "bottom":
    case "left":
      element[property] = px(value);
      break;
    case "insetInlineStart":
      element.left = px(value);
      break;
    case "insetInlineEnd":
      element.right = px(value);
      break;
    default:
      break;
  }
  return target;
}

export interface HitArea {
  /** Visible size, for example `16×16px`. */
  size: string;
  /** Size of the area that catches the pointer. */
  width: number;
  height: number;
  /** The pseudo-element that extends it, if any. */
  pseudo: PseudoName | null;
}

/** Hit area of an element with a known size below `minSize` in at least one dimension; `null` when it's big enough or unknown. */
export function hitArea(target: Target, minSize: number): HitArea | null {
  settleHitAreaClasses(target);
  const { width, height } = target;
  if (width === null && height === null) return null;
  if ((width === null || width >= minSize) && (height === null || height >= minSize)) return null;
  const size = width !== null && height !== null ? `${width}×${height}px` : width !== null ? `${width}px wide` : `${height}px tall`;
  let best: HitArea = { size, width: width ?? minSize, height: height ?? minSize, pseudo: null };
  for (const name of ["after", "before"] as const) {
    const pseudo = target.pseudos[name];
    if (!pseudo.absolute || pseudo.passThrough) continue;
    const grow = (a: number | null, b: number | null) => -(a ?? 0) - (b ?? 0);
    const areaWidth = Math.max(pseudo.width ?? 0, (width ?? minSize) + grow(pseudo.left, pseudo.right));
    const areaHeight = Math.max(pseudo.height ?? 0, (height ?? minSize) + grow(pseudo.top, pseudo.bottom));
    // Smaller than the element and inside it (a toggle's knob, a dot): decoration, not a hit area.
    const elementWidth = width ?? minSize;
    const elementHeight = height ?? minSize;
    if (areaWidth <= elementWidth && areaHeight <= elementHeight && (areaWidth < elementWidth || areaHeight < elementHeight)) continue;
    if (Math.min(areaWidth, areaHeight) > Math.min(best.width, best.height) || best.pseudo === null) {
      best = { size, width: areaWidth, height: areaHeight, pseudo: name };
    }
  }
  return best;
}

/** Spacing step that grows the smaller side to `minSize` from both edges, in half steps: `16px` to `1` (4px each side). */
export function slopStep(target: Target, minSize: number, spacing: number): string {
  const smallest = Math.min(target.width ?? minSize, target.height ?? minSize);
  const steps = Math.ceil(((minSize - smallest) / 2 / spacing) * 2) / 2;
  return String(steps);
}

/** The pseudo-element free for a fix: `after`, or `before` if `after` is taken; `null` if both are. */
export function freePseudo(target: Target): PseudoName | null {
  settleHitAreaClasses(target);
  if (!target.pseudos.after.used) return "after";
  if (!target.pseudos.before.used) return "before";
  return null;
}

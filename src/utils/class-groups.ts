import { policyMatcher, type PropPolicy } from "./annotations.ts";

/**
 * Named groups of utilities for `@systomic-allow className <group>` and `@systomic-disallow className <group>`.
 * Matched against the utility without variants, `!` and leading `-`.
 */
const PLACEMENT = [
  /^m[xytrblse]?-/,
  /^(static|fixed|absolute|relative|sticky)$/,
  /^(inset|inset-x|inset-y|inset-s|inset-e|top|right|bottom|left|start|end)-/,
  /^z-/,
  /^(self|justify-self|place-self)-/,
  /^order-/,
  /^(col|row)-(span|start|end)-/,
  /^(col|row)-(auto|span-full)$/,
  /^(grow|shrink)(-\d+)?$/,
  /^basis-/,
  /^flex-(1|auto|initial|none)$/,
  /^(hidden|block|inline-block|inline|contents)$/,
];

const SIZING = [/^(w|h|size|min-w|min-h|max-w|max-h)-/, /^aspect-/];

export const CLASS_GROUPS: Record<string, RegExp[]> = {
  /** Where the component sits: margin, position, z-index, grid/flex child placement, display toggles. */
  placement: PLACEMENT,
  /** How big the component is: width, height, size, min/max, aspect ratio. */
  sizing: SIZING,
  /** `placement` + `sizing`. */
  layout: [...PLACEMENT, ...SIZING],
};

function globToRegExp(glob: string): RegExp {
  const escaped = glob.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*");
  return new RegExp(`^${escaped}$`);
}

const asPolicy = (rule: PropPolicy | string[]): PropPolicy => (Array.isArray(rule) ? { allow: rule, disallow: [] } : rule);

const expandWith = (groups: Record<string, RegExp[]>) => (value: string) => {
  const patterns = groups[value] ?? [globToRegExp(value)];
  return (input: string) => patterns.some((pattern) => pattern.test(input));
};

/** Build a matcher from the `@systomic-allow` / `@systomic-disallow` values of `className`. */
export function classMatcher(rule: PropPolicy | string[]): (utility: string) => boolean {
  return policyMatcher(asPolicy(rule), expandWith(CLASS_GROUPS));
}

/**
 * The same groups for CSS properties (inline styles, StyleX), for `style <group>`.
 * Matched against camelCase property names.
 */
const PLACEMENT_PROPERTIES = [
  /^margin/,
  /^(position|zIndex|order|display)$/,
  /^(inset|top|right|bottom|left)/,
  /^(alignSelf|justifySelf|placeSelf)$/,
  /^grid(Area|Column|Row)/,
  /^flex(Grow|Shrink|Basis)?$/,
];

const SIZING_PROPERTIES = [/^(min|max)?(Width|Height|InlineSize|BlockSize)$/i, /^aspectRatio$/];

export const STYLE_GROUPS: Record<string, RegExp[]> = {
  placement: PLACEMENT_PROPERTIES,
  sizing: SIZING_PROPERTIES,
  layout: [...PLACEMENT_PROPERTIES, ...SIZING_PROPERTIES],
};

/** Build a matcher from the `@systomic-allow` / `@systomic-disallow` values of `style` or `xstyle`. */
export function styleMatcher(rule: PropPolicy | string[]): (property: string) => boolean {
  return policyMatcher(asPolicy(rule), expandWith(STYLE_GROUPS));
}

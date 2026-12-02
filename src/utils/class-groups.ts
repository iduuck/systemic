/**
 * Named groups of utilities for `@systemic-allow className <group>`.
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

/** Build a matcher from the values of `@systemic-allow className ...`. */
export function classMatcher(values: string[]): (utility: string) => boolean {
  if (values.includes("*")) return () => true;
  const patterns: RegExp[] = [];
  for (const value of values) {
    if (value === "none") continue;
    const group = CLASS_GROUPS[value];
    if (group) patterns.push(...group);
    else patterns.push(globToRegExp(value));
  }
  return (utility) => patterns.some((pattern) => pattern.test(utility));
}

/**
 * The same groups for CSS properties (inline styles, StyleX), for `@systemic-allow style <group>`.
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

/** Build a matcher from the values of `@systemic-allow style ...`. */
export function styleMatcher(values: string[]): (property: string) => boolean {
  if (values.includes("*")) return () => true;
  const patterns: RegExp[] = [];
  for (const value of values) {
    if (value === "none") continue;
    const group = STYLE_GROUPS[value];
    if (group) patterns.push(...group);
    else patterns.push(globToRegExp(value));
  }
  return (property) => patterns.some((pattern) => pattern.test(property));
}

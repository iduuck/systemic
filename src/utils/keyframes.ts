import { LOOPING_CLASS } from "./durations.ts";

/**
 * Keyframe animations that play when an element changes state (opens, closes, expands).
 * Keyframes always start from their first frame, so a state change in the middle of one makes the element jump.
 * Shared by the Oxlint rule and its Stylelint counterpart (`prefer-transition`).
 */

/**
 * Tailwind utilities that run `@keyframes`: `animate-in` / `animate-out` (tw-animate-css, tailwindcss-animate),
 * `animate-accordion-down`, `animate-[slide_300ms]`, `animate-(--drawer)`. Not looping ones (`animate-spin`) or `animate-none`.
 */
export function isKeyframeClass(utility: string): boolean {
  return utility.startsWith("animate-") && utility !== "animate-none" && !LOOPING_CLASS.test(utility) && !/(^|[^a-z])infinite([^a-z]|$)/.test(utility);
}

/**
 * Variants for an open / closed / expanded state: `data-[state=open]:`, `data-open:`, `data-[closed]:`,
 * `aria-expanded:`, `open:`, also behind `group-` / `peer-` / `in-` and with a `/name` group label.
 */
const STATE_VARIANT =
  /^(?:(?:group|peer|in)-)?(?:data-\[state=[\w-]+\]|data-\[(?:open|closed|expanded|collapsed|panel-open)\]|data-(?:open|closed|expanded|collapsed|panel-open)|aria-expanded|aria-\[expanded=(?:true|false)\]|open)(?:\/[\w-]+)?$/;

export function stateVariant(variants: string[]): string | null {
  return variants.find((variant) => STATE_VARIANT.test(variant)) ?? null;
}

/**
 * Selectors for an open / closed / expanded state: `[data-state="open"]`, `[data-open]`, `[aria-expanded="true"]`,
 * `details[open]`, `:popover-open`, `:open`, `.is-open`, `.open`, `.expanded`.
 */
const STATE_SELECTOR =
  /\[\s*(?:data-state|data-(?:open|closed|expanded|collapsed|panel-open)|aria-expanded|open)\s*(?:[~|^$*]?=\s*(?:"[^"]*"|'[^']*'|[^\]\s]*)\s*(?:[is]\s*)?)?\]|:(?:popover-)?open(?![\w-])|\.(?:is-)?(?:open|closed|expanded|collapsed)(?![\w-])/;

/** The state part of a selector or StyleX condition (`[data-state="open"]`), if it has one. */
export function stateInSelector(selector: string): string | null {
  return STATE_SELECTOR.exec(selector)?.[0] ?? null;
}

/**
 * Whether an `animation` / `animation-name` value runs keyframes once (not `none`, not looping).
 * In a list (`drawer-in 500ms, shimmer 2s infinite`), one animation that runs once is enough.
 */
export function runsKeyframesOnce(value: string): boolean {
  return value.split(/,(?![^(]*\))/).some((item) => {
    const trimmed = item.trim();
    if (!trimmed || /^(none|initial|inherit|unset|revert(-layer)?)$/i.test(trimmed)) return false;
    return !/\binfinite\b/i.test(trimmed);
  });
}

/**
 * Words in a condition that name an open / closed state: `open`, `isOpen`, `state === "closed"`, `isExpanded`.
 * Broader words (`show`, `visible`, `state`) would also match one-off conditions like `showToast` or `formState`.
 */
const STATE_WORD = /^(open|opened|opening|close|closed|closing|expand|expanded|expanding|collapse|collapsed|collapsing)$/;

/** Whether a condition in the code is about an open / closed state, not `reducedMotion`, `isMobile` or `true`. */
export function isStateCondition(source: string): boolean {
  const words = source.replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase().split(/[^a-z0-9]+/);
  return words.some((word) => STATE_WORD.test(word));
}

import { type AnimationCascade, LOOPING_CLASS } from "./durations.ts";

/**
 * Keyframe animations that play when an element changes state (opens, closes, expands).
 * Keyframes always start from their first frame, so a state change in the middle of one makes the element jump.
 * Shared by the Oxlint rule and its Stylelint counterpart (`prefer-transition`).
 */

/**
 * Tailwind utilities that run `@keyframes`: `animate-in` / `animate-out` (tw-animate-css, tailwindcss-animate),
 * `animate-accordion-down`, `animate-[slide_300ms]`, `animate-(--drawer)`. Not looping ones (`animate-spin`,
 * `animate-[spin_1s_linear_infinite]`) or `animate-none`.
 */
export function isKeyframeClass(utility: string): boolean {
  if (!utility.startsWith("animate-") || utility === "animate-none" || LOOPING_CLASS.test(utility)) return false;
  if (ANIMATION_MODIFIER.test(utility)) return false;
  return !/(^|[\s_[,])infinite([\s_\],]|$)/.test(utility);
}

/** Modifiers of another animation (tailwindcss-animated): `animate-duration-300`, `animate-delay-100`, `animate-once`. */
const ANIMATION_MODIFIER =
  /^animate-(once|twice|thrice|infinite|iteration-.+|duration-.+|delay-.+|ease-.+|fill-.+|normal|reverse|alternate|alternate-reverse|play|run|paused|running|stop)$/;

/** Classes that make the animation loop: `animate-infinite` (tailwindcss-animated), `repeat-infinite` (tw-animate-css). */
export function isLoopModifier(utility: string): boolean {
  return /^(animate-infinite|animate-iteration-\[infinite\]|repeat-infinite)$/.test(utility);
}

/** `open`, `closed`, `delayed-open`, `instant-open`, `expanded`, `collapsed`: values of an open / closed state. */
const STATE_VALUE = String.raw`[\w-]*(?:open|closed|expanded|collapsed)[\w-]*`;

/**
 * Variants for an open / closed / expanded state: `data-[state=open]:`, `data-open:`, `data-[closed]:`,
 * `aria-expanded:`, also behind `group-` / `peer-` / `in-` and with a `/name` group label.
 * Other `data-state` values (`active`, `checked`, `loading`) aren't an open / closed state. Native `open:` isn't
 * either: `<dialog>` / `<details>` go from `display: none` to shown, so their animations play on mount.
 */
const STATE_VARIANT = new RegExp(
  String.raw`^(?:(?:group|peer|in)-)?(?:data-\[state=${STATE_VALUE}\]|data-\[(?:open|closed|expanded|collapsed|panel-open)\]|data-(?:open|closed|expanded|collapsed|panel-open)|aria-expanded|aria-\[expanded=(?:true|false)\])(?:\/[\w-]+)?$`,
);

export function stateVariant(variants: string[]): string | null {
  return variants.find((variant) => STATE_VARIANT.test(variant)) ?? null;
}

/**
 * Selectors for an open / closed / expanded state: `[data-state="open"]`, `[data-open]`, `[aria-expanded="true"]`,
 * `.is-open`, `.open`, `.expanded`. Not native `[open]`, `:open` or `:popover-open`: those elements go from
 * `display: none` to shown, so their animations play on mount and closing hides them at once.
 */
const STATE_SELECTOR = new RegExp(
  [
    String.raw`\[\s*data-state\s*[~|^$*]?=\s*(?:"${STATE_VALUE}"|'${STATE_VALUE}'|${STATE_VALUE})\s*(?:[is]\s*)?\]`,
    String.raw`\[\s*(?:data-(?:open|closed|expanded|collapsed|panel-open)|aria-expanded)\s*(?:[~|^$*]?=\s*(?:"[^"]*"|'[^']*'|[^\]\s]*)\s*(?:[is]\s*)?)?\]`,
    String.raw`\.(?:is-)?(?:open|closed|expanded|collapsed)(?![\w-])`,
  ].join("|"),
);

/** The state part of a selector or StyleX condition (`[data-state="open"]`), if it has one. */
export function stateInSelector(selector: string): string | null {
  return STATE_SELECTOR.exec(selector)?.[0] ?? null;
}

/** Whether an `animation` / `animation-name` value names keyframes (not `none` or a CSS-wide keyword) in any of its items. */
export function namesKeyframes(value: string): boolean {
  return value.split(/,(?![^(]*\))/).some((item) => {
    const trimmed = item.trim();
    return trimmed !== "" && !/^(none|initial|inherit|unset|revert(-layer)?)$/i.test(trimmed);
  });
}

/**
 * Whether at least one animation in effect runs once, from the winning `animation-name` and
 * `animation-iteration-count` (see `animationCascade`): `drawer-in 500ms, shimmer 2s infinite` does.
 */
export function cascadeRunsOnce(cascade: AnimationCascade): boolean {
  const { loops } = cascade;
  if (loops.length === 0) return true;
  const count = Math.max(cascade.names ?? loops.length, 1);
  for (let i = 0; i < count; i++) if (!loops[i % loops.length]) return true;
  return false;
}

/**
 * Words that name an open / closed state: `open`, `isOpen`, `state === "closed"`, `isExpanded`.
 * Verbs (`close`, `expand`) and broader words (`show`, `visible`, `state`) would also match conditions that aren't
 * a state, like `closeOnEscape`, `canExpand`, `showToast` or `formState`.
 */
const STATE_WORD = /^(open|opened|opening|closed|closing|expanded|expanding|collapsed|collapsing)$/;

/**
 * Whether a condition in the code is about an open / closed state, not `reducedMotion`, `isMobile` or `true`.
 * The state word has to end a name (`isOpen`, `sheetOpen`, `"closed"`), so settings and timestamps around it
 * (`defaultOpen`, `openDelay`, `openOnHover`, `closedAt`) don't count: they don't change while it animates.
 */
/** First words of settings and callbacks: `defaultOpen`, `canOpen`, `shouldOpen`, `onOpen`, `handleOpen`. */
const NOT_A_STATE = /^(default|initial|can|should|will|allow|auto|on|handle|to|set)$/;

export function isStateCondition(source: string): boolean {
  return [...source.matchAll(/[A-Za-z_$][\w$-]*/g)].some(([name]) => {
    const words = name.replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
    return words.length > 0 && !NOT_A_STATE.test(words[0] as string) && STATE_WORD.test(words.at(-1) as string);
  });
}

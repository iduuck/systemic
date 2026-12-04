/**
 * Animation duration limits per kind of element.
 *
 * | Element                  | Max     |
 * | ------------------------ | ------- |
 * | Button press feedback    | 160ms   |
 * | Tooltips, hover cards    | 200ms   |
 * | Dropdowns, selects, menus, popovers | 250ms |
 * | Everything else          | 300ms   |
 * | Toasts                   | 400ms   |
 * | Modals, drawers, sheets  | 500ms   |
 */
export type DurationCategory = "press" | "tooltip" | "dropdown" | "default" | "toast" | "modal";

export const DEFAULT_LIMITS: Record<DurationCategory, number> = {
  press: 160,
  tooltip: 200,
  dropdown: 250,
  default: 300,
  toast: 400,
  modal: 500,
};

export const CATEGORY_LABELS: Record<DurationCategory, string> = {
  press: "Press feedback",
  tooltip: "Tooltips",
  dropdown: "Dropdowns, selects and menus",
  default: "UI animations",
  toast: "Toasts",
  modal: "Modals, drawers and sheets",
};

/** Checked in this order against kebab-cased names (`DropdownMenuContent` → `dropdown-menu-content`). */
const NAME_PATTERNS: [DurationCategory, RegExp][] = [
  ["toast", /(^|-)(toast|toaster|snackbar|sonner)(-|$)/],
  ["tooltip", /(^|-)(tooltip|hover-card|hovercard|preview-card)(-|$)/],
  ["modal", /(^|-)(dialog|modal|drawer|sheet|lightbox)(-|$)/],
  ["dropdown", /(^|-)(dropdown|menu|menubar|select|combobox|popover|listbox|autocomplete|command)(-|$)/],
];

/** `DropdownMenu.Content` → `dropdown-menu-content`; `.toast > .title` → `toast-title`. */
export function kebabName(name: string): string {
  return name
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase();
}

const ROLE_CATEGORIES: Record<string, DurationCategory> = {
  dialog: "modal",
  alertdialog: "modal",
  tooltip: "tooltip",
  menu: "dropdown",
  listbox: "dropdown",
};

export function categoryOfName(name: string): DurationCategory | null {
  const kebab = kebabName(name);
  for (const [category, pattern] of NAME_PATTERNS) if (pattern.test(kebab)) return category;
  return null;
}

export function categoryOfRole(role: string): DurationCategory | null {
  return ROLE_CATEGORIES[role] ?? null;
}

/** `150ms` / `.2s` → ms. */
export function timeToMs(value: string): number | null {
  const match = /^\s*(\d*\.?\d+)(ms|s)\s*$/i.exec(value);
  if (!match) return null;
  const number = Number(match[1]);
  return (match[2] as string).toLowerCase() === "s" ? number * 1000 : number;
}

const TIME = /(?<![\w.-])(\d*\.?\d+)(ms|s)(?![\w-])/gi;

/**
 * Durations in a CSS value. For `transition` / `animation` shorthands only the first time of each
 * comma-separated item counts (the second is the delay); looping animations (`infinite`) are skipped,
 * also when the `animation-iteration-count` next to it is `infinite` for that item (the list repeats, as in CSS).
 */
export function durationsOf(property: string, value: string, iterationCount?: string): { ms: number; raw: string }[] {
  const shorthand = /^(transition|animation)$/i.test(property);
  const counts = iterationCount === undefined ? [] : splitTopLevel(iterationCount);
  const out: { ms: number; raw: string }[] = [];
  for (const [index, item] of splitTopLevel(value).entries()) {
    if (/\binfinite\b/i.test(item)) continue;
    if (counts.length > 0 && /\binfinite\b/i.test(counts[index % counts.length] as string)) continue;
    const times = [...item.matchAll(TIME)];
    for (const time of shorthand ? times.slice(0, 1) : times) {
      const ms = timeToMs(time[0]);
      if (ms !== null) out.push({ ms, raw: time[0] });
    }
  }
  return out;
}

/** Splits at commas outside parentheses, so `var(--speed, 1)` stays in one item. */
function splitTopLevel(value: string): string[] {
  const items: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < value.length; i++) {
    const char = value[i];
    if (char === "(") depth++;
    else if (char === ")") depth = Math.max(0, depth - 1);
    else if (char === "," && depth === 0) {
      items.push(value.slice(start, i));
      start = i + 1;
    }
  }
  items.push(value.slice(start));
  return items;
}

export const DURATION_PROPERTIES = /^(transition|transition-duration|animation|animation-duration|transitionDuration|animationDuration)$/;

/** `animation` / `animation-duration` (any casing): durations that `animation-iteration-count: infinite` turns into loops. */
export const ANIMATION_PROPERTY = /^(animation|animation-duration|animationDuration)$/;
export const ITERATION_COUNT_PROPERTY = /^(animation-iteration-count|animationIterationCount)$/;

/** Tailwind `duration-*` in ms: `duration-500`, `duration-[0.5s]`. `null` for tokens (`duration-(--x)`) and non-durations. */
export function tailwindDuration(utility: string): number | null {
  const match = /^duration-(\d+|\[[^\]]+\])$/.exec(utility);
  if (!match) return null;
  const value = match[1] as string;
  if (value.startsWith("[")) return timeToMs(value.slice(1, -1));
  return Number(value);
}

/** Looping utilities: their duration is a cycle, not a UI transition (spinners, pulses). */
export const LOOPING_CLASS = /^animate-(spin|ping|pulse|bounce)$/;

export function formatMs(ms: number): string {
  return `${Number.isInteger(ms) ? ms : Number(ms.toFixed(1))}ms`;
}

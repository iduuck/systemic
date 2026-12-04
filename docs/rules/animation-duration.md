# `systomic/animation-duration`

[← All rules](../../README.md#rules)

| Category | Default | Stylelint |
| --- | --- | --- |
| Rule | `warn` | yes (`warning`) |

UI animations stay short. A 180ms dropdown feels more responsive than a 400ms one, and a faster spinner makes the app feel like it loads faster, even when the load time is the same. Modals, drawers, sheets and toasts are the exceptions.

| What animates | Max | Recognized by |
| --- | --- | --- |
| Press feedback | 160ms | `active:` classes, `:active`, Motion `whileTap` |
| Tooltips, hover cards | 200ms | `Tooltip…`, `HoverCard…`, `PreviewCard…`, `role="tooltip"` |
| Dropdowns, selects, menus, popovers | 250ms | `DropdownMenu…`, `Select…`, `Combobox…`, `Popover…`, `Menu…`, `role="menu"` / `"listbox"` |
| Everything else | 300ms | |
| Toasts | 400ms | `Toast…`, `Toaster`, `Snackbar`, `Sonner` |
| Modals, drawers, sheets | 500ms | `Dialog…`, `Modal…`, `Drawer…`, `Sheet…`, `role="dialog"` |
| Marketing, explanatory animations | any | exclude their files with `ignore` |

```tsx
<DropdownMenu.Content className="duration-[400ms]" />   // reported: dropdowns ≤ 250ms
<Dialog.Content className="duration-500" />              // fine: modals ≤ 500ms
<button className="duration-300 active:scale-95" />      // reported: press feedback ≤ 160ms
<motion.div transition={{ duration: 0.6 }} />            // reported: ≤ 300ms
```

> `duration-[400ms]` is 400ms. Dropdowns, selects and menus stay at or under 250ms: shorter animations feel more responsive.

What animates is decided from the element's own name or `role` first, then press feedback, then the enclosing elements, components, variables and style keys (`function DialogContent`, `const sheetVariants = cva(…)`, `stylex.create({ tooltip: … })`). In CSS, from the selector (`.dialog-content`, `[role=dialog]`, `.button:active`), including the outer selectors when nested.

Checked:

- Tailwind `duration-*` (`duration-500`, `duration-[0.4s]`) in classes, `cva` / `tv` and `@apply`.
- Inline styles, StyleX and CSS: `transition`, `transition-duration`, `animation`, `animation-duration`. In shorthands only the duration counts, not the delay.
- Motion: `duration` / `visualDuration` (seconds) in `transition` and in `animate` / `exit` / `whileTap` / `variants` objects, also through a `const` in the same file.

Not reported:

- Loops: `animate-spin` / `ping` / `pulse` / `bounce`, Motion `repeat`, and animations whose iteration count is `infinite`. The count follows the cascade of the style object or CSS rule: the last `animation` or `animation-iteration-count` wins, `!important` first, and static spreads count (a conditional spread like `...(on && { … })` is unknown). The `animation-name` list sets how many animations there are, and the duration and count lists repeat or truncate to it. A StyleX conditional count loops only if every branch is `infinite`. Counts that can't be read (`var(--count)`, a dynamic spread) are not loops, except that a dynamic spread keeps the `animation` shorthand's own `infinite`, and a `var()` item makes the whole `animation-iteration-count` list unknown, since it can expand to several counts.
- Tokens: `duration-(--slow)`, `var(--duration-slow)`, custom property definitions.
- Delays (`delay-700`, the second time in `transition`).

A suggestion shortens the value to the limit (`duration-300`, `duration: 0.3`, `"transform 300ms"`). It isn't an autofix, because the right value is often below the limit.

| Option | Default |
| --- | --- |
| `limits` | `{ press: 160, tooltip: 200, dropdown: 250, default: 300, toast: 400, modal: 500 }`, merged |
| `components` | `{}`: names → category, e.g. `{ "CommandPalette": "modal" }` |
| `ignore` | `[]`: file globs relative to the package root (marketing pages, onboarding) |
| `attributes`, `callees`, `styleAttributes` | see [styling](../styling.md) |

Stylelint takes `limits` too: `"systomic/animation-duration": [true, { limits: { default: 250 } }]`.

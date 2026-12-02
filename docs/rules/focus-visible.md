# `systemic/focus-visible`

[← All rules](../../README.md#rules)

| Category | Default | Stylelint |
| --- | --- | --- |
| Rule | `error` | yes |

`focus:`, `group-focus:` and `peer-focus:` (including named groups) are reported and fixed to their `-visible` variant. `focus-within:` is fine.

In StyleX, `":focus"` keys inside `stylex.create` (also combined, like `":focus:hover"`) are fixed to `":focus-visible"`. Inline styles can't express `:focus`.

Text inputs show focus for mouse users too, so `input`, `textarea` and `select` are ignored by default.

| Option | Default |
| --- | --- |
| `ignoreElements` | `["input", "textarea", "select"]` |
| `attributes` | `["className", "class"]` |
| `callees` | `["cn", "clsx", "cx", "classnames", "twMerge", "twJoin", "cva", "tv"]` |

## Stylelint

For `.css` / `.scss` files (see [Stylelint](../styling.md#stylelint)): `:focus` in selectors and `focus:` in `@apply`, with autofix. `input`, `textarea` and `select` are ignored (`ignoreSelectors`, regex list).

See [Styling](../styling.md) for how classes, inline styles, StyleX and stylesheets are read.

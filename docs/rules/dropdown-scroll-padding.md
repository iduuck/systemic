# `systemic/dropdown-scroll-padding`

[← All rules](../../README.md#rules)

| Category | Default | Stylelint |
| --- | --- | --- |
| Rule | `warn` | yes (`warning`) |

A select, combobox or menu that scrolls usually has a bit of padding around its items. When the keyboard moves to an item outside the visible area, the browser scrolls it into view flush against the edge, ignoring that padding. `scroll-padding-block` tells the scroll container to keep the same gap.

```tsx
<Select.Content className="max-h-64 overflow-y-auto p-1" />              // reported, fixed:
<Select.Content className="max-h-64 overflow-y-auto p-1 scroll-py-1" />
```

> `<Select.Content>` scrolls and has `p-1`, but no scroll padding: an item scrolled into view with the keyboard sits flush against the edge. Add `scroll-py-1`.

Reported when an element:

- is a dropdown list: its name (`Select…`, `Combobox…`, `DropdownMenu…`, `Menu…`, `Popover…`, `Listbox…`, cmdk `CommandList`), `role="listbox"` / `"menu"`, names in `components`, or it sits in one (`<Popover.Content><div …>`, `function SelectContent()`),
- scrolls: `overflow-y-auto`, `overflow-auto`, `overflow-*-scroll`, `overflow` / `overflowY` in inline styles or StyleX,
- has vertical padding: `p-*`, `py-*`, `pt-*`, `pb-*`, `padding`, `paddingBlock`, `paddingTop` / `paddingBottom`,
- and no scroll padding: `scroll-p-*`, `scroll-py-*`, `scroll-pt-*` / `scroll-pb-*`, `scrollPadding*`.

The autofix appends the matching classes to a plain `className` string (`p-1` → `scroll-py-1`, `md:pb-2` → `md:scroll-pb-2`). For styles, the message names the value (`scrollPaddingBlock: 4`).

Not reported: scrolling content that isn't a dropdown (dialogs, articles, sidebars).

In CSS (Stylelint), the same check runs per rule whose selector names a dropdown (`.select-content`, `[role=listbox]`, `.menu`, also through nesting), including `@apply`.

| Option | Default |
| --- | --- |
| `components` | `[]`: extra dropdown component names |
| `attributes`, `callees`, `styleAttributes` | see [styling](../styling.md) |

From a [design engineering tip by nick](https://x.com/n___vc/status/2120560915552842188) ([nick.qa](https://nick.qa)).

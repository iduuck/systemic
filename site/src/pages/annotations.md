---
layout: ../layouts/GuideLayout.astro
title: Annotations
lede: Components describe their own contract in a comment above the declaration. Call sites in any file, or any package, are checked against it.
---

## `@systemic-allow`

What a call site may pass. One line per prop; props without a line aren't checked. Used by [`component-overrides`](/rules/component-overrides).

```tsx
/**
 * @systemic-allow className placement
 * @systemic-allow style none
 * @systemic-allow tone neutral danger
 */
export function Button(props: ButtonProps) {}
```

```tsx
<Button className="mt-4" tone="danger" />              // fine
<Button className="h-[52px] bg-red-500" tone="primary" /> // reported, twice
```

| Prop | Values |
| --- | --- |
| `className` | `none`, `*`, class groups (`placement`, `sizing`, `layout`), or globs like `w-*`. |
| `style`, `xstyle` | `none`, `*`, property groups, CSS properties or globs (`width margin*`). |
| any other prop | `none`, `*`, or the allowed literal values. |

## `@systemic-parts`

The parts a composable component needs. `|` lists alternatives. Used by [`required-parts`](/rules/required-parts).

```tsx
/**
 * @systemic-parts AccordionItem AccordionTrigger AccordionPanel
 */
export function Accordion(props: AccordionProps) {}

/** @systemic-parts DialogContent|DialogPopup DialogTitle */
export function Dialog(props: DialogProps) {}
```

## `@systemic-overlay`

Marks an app component as an overlay that must stay mounted and open through `open`. Components ending in `Dialog`, `Modal`, `Sheet`, `Drawer` or `Popover` are overlays without it. Used by [`no-conditional-overlay`](/rules/no-conditional-overlay).

```tsx
/** @systemic-overlay */
export function Confirm(props: ConfirmProps) {}
```

## Across files and packages

Annotations are read where the component is declared: relative and aliased imports, barrel files, default exports and packages in `node_modules`.

- **Workspace packages:** add a `source` condition to `exports` that points at the sources, and annotations are read straight from the `.tsx` files.
- **Published packages:** annotations are read from the `.d.ts` files. `tsc` keeps JSDoc comments unless `removeComments` is on.

After changing an annotation, editors update call sites in other files when those are linted again. CI is not affected.

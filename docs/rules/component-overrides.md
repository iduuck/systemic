# `systomic/component-overrides`

[← All rules](../../README.md#rules)

| Category | Default | Stylelint |
| --- | --- | --- |
| Rule | `error` | no |

A component declares what call sites may pass in a block comment directly above its declaration:

```tsx
/**
 * @systomic-allow className placement
 * @systomic-allow style none
 * @systomic-allow tone neutral danger
 */
export function Button(props: ButtonProps) {}
```

```tsx
<Button className="mt-4 h-[52px] bg-red-500" style={{ height: 52 }} tone="primary" />
//                      ^^^^^^^^ ^^^^^^^^^^  ^^^^^                  ^^^^^^^^^^^^^^
```

One line per prop: `@systomic-allow <prop> <values...>`. Props without a line are not checked.

| Prop | Values |
| --- | --- |
| `className` | `none`, `*`, class groups, or globs like `w-*`. |
| `style`, `xstyle` | `none`, `*`, property groups, CSS properties or globs (`width margin*`). Inline objects and StyleX styles. `{...stylex.props()}` counts as `style`. |
| any other prop | `none`, `*`, or allowed literal values. |

Class groups, matched against the utility without variants, `!` and leading `-`:

- `placement`: margin, position, inset, z-index, `self-*`, `order-*`, grid/flex child placement, display toggles (`hidden`, `block`).
- `sizing`: `w-*`, `h-*`, `size-*`, `min-*`/`max-*`, `aspect-*`.
- `layout`: `placement` + `sizing`.

The same groups work for `style`, matched against camelCase CSS properties (`marginTop`, `position`, `gridColumn`, `width`, `aspectRatio`, …).

The rule follows relative and aliased imports, package imports, barrel files (`export *`, `export { X } from`) and default exports. Class strings behind variables, `cva` and imports are checked (see "Class strings behind references"), and CSS-module classes must only set CSS properties from the allowed groups (`.big { height }` breaks `placement`). Values only known at runtime are not checked.

## Design system as a package

Package imports (`import { Button } from "@acme/ui"`) are resolved through `node_modules` and the package's `exports` (including `./*` patterns), or `source` / `types` / `module` / `main` without `exports`. Conditions are tried in this order: `source`, `types`, `import`, `module`, `default`, `require`. A condition whose file doesn't exist is skipped.

- **Workspace packages:** add a `source` condition pointing to the sources, and the annotations are read straight from the `.tsx` files.
- **Published packages:** annotations are read from the `.d.ts` files. `tsc` keeps JSDoc comments there unless `removeComments` is on. For `./button.js` imports, `button.d.ts` / `button.tsx` next to it are tried first.

```jsonc
"settings": {
  "systomic": {
    // Only follow these packages (globs). Default: every installed package.
    "packages": ["@acme/*"],
    // `exports` conditions, in order.
    "conditions": ["source", "types", "import", "module", "default", "require"]
  }
}
```

Setting `packages` is recommended: otherwise any capitalised import from a large library (icon sets) has its declaration file parsed once per lint run, just to find no annotations.

Annotations are read from other files, so after changing one, the editor only updates call sites in other files when they are linted again. CI is not affected.

See [Styling](../styling.md) for how classes, inline styles, StyleX and stylesheets are read.

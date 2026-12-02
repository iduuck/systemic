# systemic

Oxlint rules (JS plugin) that keep UI code aligned with the design system.

The plugin is called `system`, so every rule is `system/<rule>`.

## Categories

- **Rules** (`configs/recommended.json`): violations of the design-system contract. Severity `error` or `warn`.
- **Suggestions** (`configs/suggestions.json`): good practice that is not strictly part of the design system. Always `warn`, never failing CI.

## Usage

```jsonc
// .oxlintrc.json
{
  "extends": ["./node_modules/systemic/configs/recommended.json", "./node_modules/systemic/configs/suggestions.json"],
  "settings": {
    // Import alias prefix → folder relative to the nearest package.json. This is the default.
    "system": { "alias": { "@/": "src/" } }
  }
}
```

## Rules

| Rule | Default | What it catches |
| --- | --- | --- |
| `system/component-overrides` | error | Props a component doesn't allow, based on its `@system-allow` annotation. |
| `system/focus-visible` | error | `focus:` variants. Autofix to `focus-visible:`. |
| `system/animated-icon-swap` | warn | `{on ? <IconA /> : <IconB />}` without animation. |

## Suggestions

| Rule | What it suggests |
| --- | --- |
| `system/prefer-dvh` | `h-dvh` instead of `h-screen` (also `min-h-*`, `max-h-*`). Editor quick-fix. |

## `system/component-overrides`

A component declares what call sites may pass in a block comment directly above its declaration:

```tsx
/**
 * @system-allow className placement
 * @system-allow style none
 * @system-allow tone neutral danger
 */
export function Button(props: ButtonProps) {}
```

```tsx
<Button className="mt-4 h-[52px] bg-red-500" style={{ height: 52 }} tone="primary" />
//                      ^^^^^^^^ ^^^^^^^^^^  ^^^^^                  ^^^^^^^^^^^^^^
```

One line per prop: `@system-allow <prop> <values...>`. Props without a line are not checked.

| Prop | Values |
| --- | --- |
| `className` | `none`, `*`, class groups, or globs like `w-*`. |
| `style` | `none`, `*`, or allowed CSS properties (`width minWidth`). |
| any other prop | `none`, `*`, or allowed literal values. |

Class groups, matched against the utility without variants, `!` and leading `-`:

- `placement`: margin, position, inset, z-index, `self-*`, `order-*`, grid/flex child placement, display toggles (`hidden`, `block`).
- `sizing`: `w-*`, `h-*`, `size-*`, `min-*`/`max-*`, `aspect-*`.
- `layout`: `placement` + `sizing`.

The rule follows relative and aliased imports, package imports, barrel files (`export *`, `export { X } from`) and default exports. Computed values (`className={classes}`) are not checked.

### Design system as a package

Package imports (`import { Button } from "@acme/ui"`) are resolved through `node_modules` and the package's `exports` (including `./*` patterns), or `source` / `types` / `module` / `main` without `exports`. Conditions are tried in this order: `source`, `types`, `import`, `module`, `default`, `require`. A condition whose file doesn't exist is skipped.

- **Workspace packages:** add a `source` condition pointing to the sources, and the annotations are read straight from the `.tsx` files.
- **Published packages:** annotations are read from the `.d.ts` files. `tsc` keeps JSDoc comments there unless `removeComments` is on. For `./button.js` imports, `button.d.ts` / `button.tsx` next to it are tried first.

```jsonc
"settings": {
  "system": {
    // Only follow these packages (globs). Default: every installed package.
    "packages": ["@acme/*"],
    // `exports` conditions, in order.
    "conditions": ["source", "types", "import", "module", "default", "require"]
  }
}
```

Setting `packages` is recommended: otherwise any capitalised import from a large library (icon sets) has its declaration file parsed once per lint run, just to find no annotations.

Annotations are read from other files, so after changing one, the editor only updates call sites in other files when they are linted again. CI is not affected.

## `system/focus-visible`

`focus:`, `group-focus:` and `peer-focus:` (including named groups) are reported and fixed to their `-visible` variant. `focus-within:` is fine.

Text inputs show focus for mouse users too, so `input`, `textarea` and `select` are ignored by default.

| Option | Default |
| --- | --- |
| `ignoreElements` | `["input", "textarea", "select"]` |
| `attributes` | `["className", "class"]` |
| `callees` | `["cn", "clsx", "cx", "classnames", "twMerge", "twJoin", "cva", "tv"]` |

## `system/animated-icon-swap`

Reports a ternary that renders two icons as JSX children unless it is inside `AnimatePresence`, an animated wrapper or a `motion.*` element. Inside `AnimatePresence`, both icons need a `key`.

| Option | Default |
| --- | --- |
| `iconSources` | `lucide-react`, `@heroicons/react/*`, `@phosphor-icons/react`, `@radix-ui/react-icons`, `@tabler/icons-react`, `react-icons/*`, `@/icons` |
| `iconNamePattern` | `^[A-Z]…Icon$` or `^Icon[A-Z]…$` |
| `animatedWrappers` | `["AnimatePresence", "IconSwap"]` |
| `animatedElementPattern` | `^(motion\|m)\.` |
| `checkAttributes` | `false` (also check `icon={a ? <A /> : <B />}`) |

## Development

```sh
pnpm install
pnpm test        # rule tests + oxlint CLI smoke test on examples/
pnpm typecheck
pnpm example     # lint examples/ with both presets
```

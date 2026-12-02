<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/header-dark.svg">
    <img src="assets/header-light.svg" alt="systemic" width="640">
  </picture>
</p>

# systemic

Oxlint rules (JS plugin) that keep UI code aligned with the design system.

The plugin is called `systemic`, so every rule is `systemic/<rule>`, and settings live under `settings.systemic`.

## Styling

Every rule that looks at styles checks all the ways to write them:

- **Tailwind classes** in `className` / `class` and class helpers (`cn`, `clsx`, `cva`, `tv`, …).
- **Inline styles**: `style={{ ... }}` (camelCase or kebab-case keys).
- **StyleX**: `stylex.create(...)`, resolved through `stylex.props(...)` spreads and `style` / `xstyle` props.
- **Stylesheets**: CSS modules (`className={styles.menu}`), stylesheets imported for their side effects (`import "./menu.css"`) and `settings.systemic.stylesheets`, including `@apply`.
- **`.css` / `.scss` files themselves**: through the Stylelint plugin (Oxlint can't lint CSS).

`systemic/animated-icon-swap` doesn't depend on styling.

Shared options: `attributes` (class attributes), `callees` (class helpers), `styleAttributes` (default `["style", "xstyle"]`).

### Class strings behind references

Class strings are followed through:

- `const` variables: `const ring = "focus:ring-2"; <button className={ring} />`
- `cva` / `tv` definitions and functions returning classes: `className={buttonVariants({ size })}`
- object maps: `sizes[size]`, `classes.root` (also `as const`)
- imports from other files and packages, same resolution as `component-overrides`.

Rules that fix strings (`focus-visible`, `prefer-dvh`) report them where they are defined, once, and leave strings in other files to the lint run of that file. Element rules (`component-overrides`, `origin-aware-scale`, `tabular-nums`) see everything an element gets and report on the element.

### Stylesheets

```jsonc
"settings": {
  "systemic": {
    // Global stylesheets whose classes are used by name (globs, relative to the package root).
    "stylesheets": ["src/styles/*.css"]
  }
}
```

CSS modules and imported stylesheets are found automatically. Plain CSS and SCSS are parsed (nesting is resolved). For an element, the rules read the declarations of its classes, the `@keyframes` they use and their `@apply`'d utilities. A declaration counts as a state (like a variant) when the selector adds anything to the class (`.menu[data-state=closed]`, `.icon:active`) or sits in `@media` / `@starting-style`.

### Stylelint

```js
// stylelint.config.mjs
export default { extends: ["systemic/configs/stylelint.mjs"] };
```

| Rule | Default | What it catches |
| --- | --- | --- |
| `systemic/focus-visible` | error | `:focus` in selectors and `focus:` in `@apply`. Autofix. `input`, `textarea`, `select` are ignored (`ignoreSelectors`). |
| `systemic/no-conditional-overlay` | error | Dialogs, sheets, popovers and menus rendered conditionally instead of opened through `open`. |
| `systemic/origin-aware-scale` | error | A class with an overlay selector (`[data-side]`, `[role=menu\|listbox\|tooltip]`, popper wrappers) or `@apply data-[side=…]` that scales (state rule, transition, keyframes, `zoom-*`) without `transform-origin`. `requireVariable` as in Oxlint. |
| `systemic/input-font-size` | warning | `font-size` / `font` / `@apply text-*` below 16px on `input`, `textarea`, `select` or `[contenteditable]` selectors, outside `@media (min-width)`. |
| `systemic/prefer-dvh` | warning | `100vh` in heights and `@apply h-screen`. No autofix. |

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
    "systemic": { "alias": { "@/": "src/" } }
  }
}
```

## Rules

| Rule | Default | What it catches |
| --- | --- | --- |
| `systemic/component-overrides` | error | Props a component doesn't allow, based on its `@systemic-allow` annotation. |
| `systemic/focus-visible` | error | `focus:` variants. Autofix to `focus-visible:`. |
| `systemic/origin-aware-scale` | error | A dropdown, popover, menu or tooltip that scales in from its center instead of its trigger. |
| `systemic/animated-icon-swap` | warn | `{on ? <IconA /> : <IconB />}` without animation. |
| `systemic/input-font-size` | warn | Text fields below 16px on phones (iOS Safari zooms in on focus). |
| `systemic/tabular-nums` | warn | An element that only shows a number without tabular figures. |

## Suggestions

| Rule | What it suggests |
| --- | --- |
| `systemic/prefer-dvh` | `h-dvh` / `100dvh` instead of `h-screen` / `100vh` (also min/max heights). Editor quick-fix. |

## `systemic/component-overrides`

A component declares what call sites may pass in a block comment directly above its declaration:

```tsx
/**
 * @systemic-allow className placement
 * @systemic-allow style none
 * @systemic-allow tone neutral danger
 */
export function Button(props: ButtonProps) {}
```

```tsx
<Button className="mt-4 h-[52px] bg-red-500" style={{ height: 52 }} tone="primary" />
//                      ^^^^^^^^ ^^^^^^^^^^  ^^^^^                  ^^^^^^^^^^^^^^
```

One line per prop: `@systemic-allow <prop> <values...>`. Props without a line are not checked.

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

### Design system as a package

Package imports (`import { Button } from "@acme/ui"`) are resolved through `node_modules` and the package's `exports` (including `./*` patterns), or `source` / `types` / `module` / `main` without `exports`. Conditions are tried in this order: `source`, `types`, `import`, `module`, `default`, `require`. A condition whose file doesn't exist is skipped.

- **Workspace packages:** add a `source` condition pointing to the sources, and the annotations are read straight from the `.tsx` files.
- **Published packages:** annotations are read from the `.d.ts` files. `tsc` keeps JSDoc comments there unless `removeComments` is on. For `./button.js` imports, `button.d.ts` / `button.tsx` next to it are tried first.

```jsonc
"settings": {
  "systemic": {
    // Only follow these packages (globs). Default: every installed package.
    "packages": ["@acme/*"],
    // `exports` conditions, in order.
    "conditions": ["source", "types", "import", "module", "default", "require"]
  }
}
```

Setting `packages` is recommended: otherwise any capitalised import from a large library (icon sets) has its declaration file parsed once per lint run, just to find no annotations.

Annotations are read from other files, so after changing one, the editor only updates call sites in other files when they are linted again. CI is not affected.

## `systemic/focus-visible`

`focus:`, `group-focus:` and `peer-focus:` (including named groups) are reported and fixed to their `-visible` variant. `focus-within:` is fine.

In StyleX, `":focus"` keys inside `stylex.create` (also combined, like `":focus:hover"`) are fixed to `":focus-visible"`. Inline styles can't express `:focus`.

Text inputs show focus for mouse users too, so `input`, `textarea` and `select` are ignored by default.

| Option | Default |
| --- | --- |
| `ignoreElements` | `["input", "textarea", "select"]` |
| `attributes` | `["className", "class"]` |
| `callees` | `["cn", "clsx", "cx", "classnames", "twMerge", "twJoin", "cva", "tv"]` |

## `systemic/animated-icon-swap`

Reports a ternary that renders two icons as JSX children unless it is inside `AnimatePresence`, an animated wrapper or a `motion.*` element. Inside `AnimatePresence`, both icons need a `key`.

| Option | Default |
| --- | --- |
| `iconSources` | `lucide-react`, `@heroicons/react/*`, `@phosphor-icons/react`, `@radix-ui/react-icons`, `@tabler/icons-react`, `react-icons/*`, `@/icons` |
| `iconNamePattern` | `^[A-Z]…Icon$` or `^Icon[A-Z]…$` |
| `animatedWrappers` | `["AnimatePresence", "IconSwap"]` |
| `animatedElementPattern` | `^(motion\|m)\.` |
| `checkAttributes` | `false` (also check `icon={a ? <A /> : <B />}`) |

## `systemic/no-conditional-overlay`

Overlays stay mounted and are opened through `open` / `onOpenChange`. Rendering them conditionally unmounts them on close, so they can't animate out, and focus isn't returned to the trigger.

```tsx
{confirming && <ConfirmDialog />}              // reported
<ConfirmDialog open={confirming} onOpenChange={setConfirming} />  // fine

function Details({ open }) {
  if (!open) return null;                      // reported
  return <Sheet open={open} />;
}
```

Reported:

- `cond && <Overlay />`, `cond ? <Overlay /> : null` (also inside a fragment), for roots and parts (`{open && <Dialog.Content />}` loses the exit animation too).
- Early returns that render nothing, before a component returns an overlay, when the condition reads the overlay's `open` value or something named like open state (`openStatePattern`: `is…`, `show…`, `…open`, `…visible`, `selected…`, `active…`, `editing…`).

Not reported:

- Feature gating: the overlay contains its own trigger (`{canEdit && <DropdownMenu.Root><DropdownMenu.Trigger />…}`).
- Picking an overlay: `isMobile ? <Drawer /> : <Dialog />`.
- Early returns on data (`if (!user) return null`).

What is an overlay: library roots and parts (`Dialog`, `AlertDialog.Root`, `Sheet`, `Drawer`, `Popover.Popup`, `DropdownMenu.Content`, `Tooltip`, `Select`, …), app components ending in `Dialog`, `Modal`, `Sheet`, `Drawer` or `Popover` (`ConfirmDialog`), names in `overlays`, and components annotated with `@systemic-overlay`:

```tsx
/** @systemic-overlay */
export function Confirm(props: ConfirmProps) {}
```

For `{open && <ConfirmDialog />}` with a plain identifier, a quick-fix renders it always with `open={open}`.

| Option | Default |
| --- | --- |
| `overlayPattern` | library overlay names and `…Dialog`/`…Modal`/`…Sheet`/`…Drawer`/`…Popover` |
| `overlays` | `[]` |
| `openStatePattern` | `(^is\|^show\|open\|visible\|shown\|^selected\|^active\|^editing)` |

## `systemic/origin-aware-scale`

A positioned overlay that scales in should grow out of its trigger, not out of its own center. The rule reports scale animations on overlays that don't set `transform-origin`.

```tsx
<DropdownMenu.Content className="data-[state=open]:zoom-in-95" />
//                    add origin-(--radix-dropdown-menu-content-transform-origin)
```

Only positioned overlays are checked, so scaling elsewhere doesn't fire (icon swaps in an icon button, `active:scale-95`, hover scale on cards, scaling children inside a menu). An element is a positioned overlay when:

- its name matches `overlayPattern` (`DropdownMenu.Content`, `PopoverContent`, `Popover.Popup`, `Menu.Positioner`, `Select.Content`, `Tooltip.Content`, `HoverCard.Content`, …) or is listed in `overlays`,
- it has `role="menu"`, `"listbox"` or `"tooltip"`, or
- it uses `data-[side=…]` variants (set by Floating UI based libraries).

Dialogs, sheets and drawers are not overlays here: they are centered or slide in, so the default origin is right.

`<Content asChild><motion.div /></Content>` and Base UI's `render={<motion.div />}` are checked as one element, since their props end up on the same DOM node.

What counts as scaling:

- **Tailwind:** `zoom-in-*` / `zoom-out-*`, or `scale-*` with a variant (`data-[state=open]:`, `data-[starting-style]:`, `starting:`) or next to a `transition` / `animate-*` class.
- **Motion:** `scale`, `scaleX`, `scaleY` in `initial`, `animate`, `exit`, `while*` or `variants`.
- **Inline styles / StyleX:** `scale`, or `transform: scale(…)` with conditional values or a `transition`, and StyleX `keyframes` with scale.

What counts as an origin: `origin-*` classes, `transformOrigin` (inline, StyleX, Motion `style`) and Motion's `originX` / `originY`. With `requireVariable: true`, only a CSS variable counts (the trigger-aware origin of the library), so `origin-top` is reported too.

For Radix and Base UI imports, the message names the right variable and offers a quick-fix that adds the class.

| Option | Default |
| --- | --- |
| `overlayPattern` | Radix / Base UI / shadcn overlay content names |
| `overlays` | `[]`: extra overlay component names |
| `roles` | `["menu", "listbox", "tooltip"]` |
| `requireVariable` | `false` |

## `systemic/input-font-size`

iOS Safari zooms into a text field whose text is smaller than 16px when it gets focus. The rule reports `input` (text types), `textarea`, `select`, `contentEditable` elements and field components (`componentPattern`: `Input`, `Textarea`, `TextField`, `…Input`) whose text is below 16px on phones.

```tsx
<input className="w-full text-sm" />
//                       ^^^^^^^ quick-fix: text-base md:text-sm
```

What size applies on phones:

- **Tailwind:** unprefixed and `max-*:` classes; `max-*:` wins. Min-width breakpoints (`md:`, `min-[…]:`, `@md:`) and pseudo-elements (`placeholder:`) don't count. States (`focus:text-sm`) do, since they zoom while they apply. Theme sizes via `fontSizes` (`{ "body": 16 }`).
- **Inline styles / StyleX:** `fontSize` or the `font` shorthand; for StyleX, `default` and `@media (max-width …)` values. Styles win over classes.
- **Stylesheets:** base declarations of CSS-module / imported classes and `@apply`.
- **Inherited:** Tailwind's preflight sets `font: inherit` on fields, so a host field without its own size takes the nearest parent's size in the same JSX tree (`<form className="text-sm">`).

Unknown sizes (`em`, `%`, `var()`, `clamp()`) and fields without any size aren't reported. Field components without overrides are left to the component.

| Option | Default |
| --- | --- |
| `componentPattern` | `(^\|[a-z])(Input\|Textarea\|TextArea\|TextField)$` |
| `fontSizes` | `{}` |
| `breakpoints` | `["sm", "md", "lg", "xl", "2xl"]` |
| `desktopBreakpoint` | `"md"` (for the quick-fix) |

## `systemic/tabular-nums`

Reports an element whose content is only a number, unless it or an enclosing element in the same JSX tree uses tabular figures. Text next to the number is fine as long as it has no letters (`$ {total}`, `{n}%`, `{h}:{m}`).

```tsx
function Cart({ total }: { total: number }) {
  return <span>{total}</span>;
  //     ^^^^^^ add `tabular-nums`
}
```

Accepted: `tabular-nums` / `normal-nums` (any variant, `cn()` included), `fontVariantNumeric` or `fontFeatureSettings: "'tnum'"` in inline styles or StyleX, and configured `tabularComponents`. Quick-fixes add the class, or the style property when the element has an inline `style` object.

### How numbers are detected

Oxlint JS plugins can't ask the TypeScript checker for types yet ([oxc#19596](https://github.com/oxc-project/oxc/issues/19596)), so the rule infers them from the source. It only reports what it can prove is a number:

- Type annotations, including destructured props, `FC<Props>`, interfaces with `extends`, type aliases, `Readonly`/`Partial`, and types imported from other files or packages (same resolution as `component-overrides`).
- Initializers: `const total = a * b`, `useState(0)`, `useState<number>()`, `useMemo(() => a * b)`, defaults (`{ count = 0 }`).
- `.map()` / `.filter()` / … callbacks over typed arrays (`products.map((p) => p.price)`).
- Arithmetic, unary `-`/`+`, `.length`, `.size`, `Math.*`, `Number()`, `parseInt`, `Date.now()`, date getters.
- Formatting: `.toFixed()`, `.toLocaleString()` on numbers, `Intl.NumberFormat#format`, functions whose declared return type is numeric, and `numericFunctions`.

Not detected: inferred types without an annotation in the chain (`const data = await fetchStats()`), generics, and numbers rendered by other components.

| Option | Default |
| --- | --- |
| `components` | `[]`: components that render their children as text (`Text`), checked like host elements |
| `tabularComponents` | `[]`: components that already apply tabular figures |
| `numericFunctions` | `[]`: functions returning formatted numbers, by name or `obj.method` |

## Development

```sh
pnpm install
pnpm test        # rule tests + oxlint CLI smoke test on examples/
pnpm typecheck
pnpm example     # lint examples/ with both presets
```

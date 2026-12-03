<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/header-dark.svg">
    <img src="assets/header-light.svg" alt="systemic" width="640">
  </picture>
</p>

# systemic

Oxlint rules (JS plugin) that keep UI code aligned with the design system.

The plugin is called `systemic`, so every rule is `systemic/<rule>`, and settings live under `settings.systemic`.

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

```js
// stylelint.config.mjs: the same rules for .css / .scss files
export default { extends: ["systemic/configs/stylelint.mjs"] };
```

Two presets:

- **Rules** (`configs/recommended.json`): violations of the design-system contract. Severity `error` or `warn`.
- **Suggestions** (`configs/suggestions.json`): good practice that is not strictly part of the design system. Always `warn`, never failing CI.

## Rules

| Rule | Default | Stylelint | What it catches |
| --- | --- | :---: | --- |
| [`component-overrides`](docs/rules/component-overrides.md) | error | | Props, classes and styles a component doesn't allow, based on its `@systemic-allow` annotation. |
| [`focus-visible`](docs/rules/focus-visible.md) | error | ✓ | `focus:` / `:focus` instead of `focus-visible`. Autofix. |
| [`no-conditional-overlay`](docs/rules/no-conditional-overlay.md) | error | | Dialogs, sheets, popovers and menus rendered conditionally instead of opened through `open`. |
| [`origin-aware-scale`](docs/rules/origin-aware-scale.md) | error | ✓ | Dropdowns, popovers, menus and tooltips that scale in from their center instead of their trigger. |
| [`required-parts`](docs/rules/required-parts.md) | error | | Accordion, Dialog, Tabs, … without a required part, based on `@systemic-parts` or the `parts` option. |
| [`animated-icon-swap`](docs/rules/animated-icon-swap.md) | warn | | `{on ? <IconA /> : <IconB />}` without animation. |
| [`animation-duration`](docs/rules/animation-duration.md) | warn | ✓ | Animations longer than their element allows: 160ms press, 200ms tooltip, 250ms dropdown, 300ms default, 400ms toast, 500ms modal. |
| [`concentric-radius`](docs/rules/concentric-radius.md) | warn | ✓ | Nested rounded corners that aren't concentric: the inner radius should be the outer radius minus padding and border. |
| [`dropdown-scroll-padding`](docs/rules/dropdown-scroll-padding.md) | warn | ✓ | Scrolling selects, comboboxes and menus with padding but no `scroll-padding-block`. Autofix. |
| [`hit-slop`](docs/rules/hit-slop.md) | warn | ✓ | Small buttons, links and controls (under 24px) without a pseudo-element that extends their hit area. |
| [`input-font-size`](docs/rules/input-font-size.md) | warn | ✓ | Text fields below 16px on phones (iOS Safari zooms in on focus). |
| [`interactive-cursor`](docs/rules/interactive-cursor.md) | warn | opt-in | Clickable elements without `cursor-pointer`, or with it, depending on the team's `cursor` choice. Autofix. |
| [`loading-skeleton`](docs/rules/loading-skeleton.md) | warn | | Loading content that renders nothing (`{data && …}`, `if (isPending) return null`, `<Suspense fallback={null}>`) instead of a skeleton: layout shift. |
| [`no-hardcoded-values`](docs/rules/no-hardcoded-values.md) | warn | | Hardcoded lengths and colors (`p-[12px]`, `bg-[#fff]`, `padding: 12`). Autofix to the scale. |
| [`prefer-temporal`](docs/rules/prefer-temporal.md) | warn | | `Date` instead of Temporal (`new Date()`, `Date.parse`, `: Date`, …), with the trap each pattern hides. |
| [`prefer-temporal-over-libraries`](docs/rules/prefer-temporal-over-libraries.md) | warn | | Imports of date libraries (moment, dayjs, date-fns, luxon, …). |
| [`tabular-nums`](docs/rules/tabular-nums.md) | warn | | Elements that only show a number, without tabular figures. |

### Suggestions

| Rule | Default | Stylelint | What it suggests |
| --- | --- | :---: | --- |
| [`max-blur`](docs/rules/max-blur.md) | warn | ✓ | Blur and backdrop blur over 20px, which get expensive to paint. |
| [`prefer-dvh`](docs/rules/prefer-dvh.md) | warn | ✓ | `dvh` instead of `h-screen` / `100vh`. |

## Styling

Rules check Tailwind classes, inline styles, StyleX and stylesheets (CSS modules, imported CSS, `@apply`), and follow class strings through variables, `cva` / `tv` and imports. Details: [docs/styling.md](docs/styling.md).

Each rule has its own page in [docs/rules](docs/rules) with examples, what is and isn't reported, and options.

## Inspiration

Many of these rules started from [Outtrue](https://jakub.kr/outtrue) by [Jakub Krehel](https://jakub.kr), a collection of lint rules for UI quality. `required-parts` and `no-hardcoded-values` are based on its `complete-composition` and `no-raw-values`. systemic adds annotations on the components themselves (`@systemic-allow`, `@systemic-parts`, `@systemic-overlay`) and checks inline styles, StyleX and stylesheets alongside Tailwind.

## Development

```sh
pnpm install
pnpm test         # rule tests + the examples check below
pnpm examples     # run Oxlint and Stylelint on examples/ and compare with the expected diagnostics
pnpm typecheck
pnpm example      # lint examples/ with both Oxlint presets
pnpm example:css  # lint examples/ CSS with the Stylelint preset
```

Every rule has a folder in [`examples/src/rules`](examples/src/rules) with `invalid.*` and `valid.*` files (plus `.css` for rules with a Stylelint counterpart). Each expected diagnostic is marked on the line above:

```tsx
{/* expect-next-line: systemic/component-overrides */}
<Button className="bg-red-500">Save</Button>
```

`pnpm examples` fails when a diagnostic is missing, when one shows up without a comment (so `valid.*` files must stay clean), or when a rule has no examples.

CI ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) runs typecheck, lint, tests and the examples check on every push to `main` and on pull requests.

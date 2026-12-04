---
layout: ../layouts/GuideLayout.astro
title: Installation
lede: systomic is an Oxlint JS plugin with a Stylelint companion. Install it next to Oxlint, extend a preset, and every rule runs on your next lint.
---

## Install

```sh
pnpm add -D systomic oxlint
```

<!-- agent-prompt -->

Stylelint is optional. Add it when you want the same checks in `.css` and `.scss` files:

```sh
pnpm add -D stylelint
```

## Oxlint

Extend one or both presets in `.oxlintrc.json`. They register the plugin, so there is nothing else to wire up.

```jsonc
// .oxlintrc.json
{
  "extends": [
    "./node_modules/systomic/configs/recommended.json",
    "./node_modules/systomic/configs/suggestions.json"
  ]
}
```

- **`recommended.json`**: violations of the design-system contract, `error` or `warn`.
- **`suggestions.json`**: good practice that is not strictly part of the design system. Always `warn`, so it never fails CI.

## Stylelint

The CSS counterparts of [`focus-visible`](/rules/focus-visible), [`origin-aware-scale`](/rules/origin-aware-scale), [`input-font-size`](/rules/input-font-size), [`animation-duration`](/rules/animation-duration), [`prefer-dvh`](/rules/prefer-dvh) and [`prefer-transition`](/rules/prefer-transition):

```js
// stylelint.config.mjs
export default { extends: ["systomic/configs/stylelint.mjs"] };
```

## Run it

```sh
pnpm oxlint
pnpm stylelint "src/**/*.css"
```

Rules with an autofix (`focus-visible`, `no-hardcoded-values`) apply it with `oxlint --fix`. Quick-fixes and suggestions show up in editors with the Oxc extension.

Next: tell systomic where your components live in [Configuration](/configuration).

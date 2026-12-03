---
layout: ../layouts/GuideLayout.astro
title: Configuration
lede: Settings shared by every rule live under `settings.systemic`. Rule options go next to the rule, like any other Oxlint rule.
---

## Shared settings

```jsonc
// .oxlintrc.json
{
  "extends": ["./node_modules/systemic/configs/recommended.json"],
  "settings": {
    "systemic": {
      // Import alias prefix → folder relative to the nearest package.json. This is the default.
      "alias": { "@/": "src/" },
      // Only follow these packages for annotations (globs). Default: every installed package.
      "packages": ["@acme/*"],
      // Global stylesheets whose classes are used by name (globs, relative to the package root).
      "stylesheets": ["src/styles/*.css"]
    }
  }
}
```

| Setting | Used for |
| --- | --- |
| `alias` | Resolving `@/components/button` to a file, to read its annotations and class strings. |
| `packages` | Which packages are followed into `node_modules`. Recommended: otherwise every capitalised import from a large library (icon sets) has its declaration file parsed once per run. |
| `conditions` | `exports` conditions, in order. Default `source`, `types`, `import`, `module`, `default`, `require`. |
| `stylesheets` | Global stylesheets. CSS modules and imported stylesheets are found automatically. |

## Rule options

Every rule page lists its options at the end. Pass them as the second item:

```jsonc
"rules": {
  "systemic/animation-duration": ["warn", { "limits": { "dropdown": 200 } }],
  "systemic/no-hardcoded-values": ["warn", { "ignore": ["src/design-system/**"] }],
  "systemic/required-parts": ["error", {
    "parts": { "Dialog": [["DialogContent", "DialogPopup"], "DialogTitle"] }
  }]
}
```

Three options are shared by every rule that reads styles: `attributes` (class attributes), `callees` (class helpers like `cn`, `clsx`, `cva`, `tv`) and `styleAttributes` (default `["style", "xstyle"]`). See [Styling](/styling).

## Severity

The presets pick a severity per rule. Override it like any Oxlint rule, or switch a rule off:

```jsonc
"rules": {
  "systemic/tabular-nums": "error",
  "systemic/prefer-temporal": "off"
}
```

## Stylelint

Stylelint rules take the same options:

```js
// stylelint.config.mjs
export default {
  extends: ["systemic/configs/stylelint.mjs"],
  rules: {
    "systemic/animation-duration": [true, { limits: { default: 250 } }],
  },
};
```

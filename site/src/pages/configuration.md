---
layout: ../layouts/GuideLayout.astro
title: Configuration
lede: Settings shared by every rule live under `settings.systomic`. Rule options go next to the rule, like any other Oxlint rule.
---

## Shared settings

```jsonc
// .oxlintrc.json
{
  "extends": ["./node_modules/systomic/configs/recommended.json"],
  "settings": {
    "systomic": {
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
  "systomic/animation-duration": ["warn", { "limits": { "dropdown": 200 } }],
  "systomic/no-hardcoded-values": ["warn", { "ignore": ["src/design-system/**"] }],
  "systomic/required-parts": ["error", {
    "parts": { "Dialog": [["DialogContent", "DialogPopup"], "DialogTitle"] }
  }]
}
```

Three options are shared by every rule that reads styles: `attributes` (class attributes), `callees` (class helpers like `cn`, `clsx`, `cva`, `tv`) and `styleAttributes` (default `["style", "xstyle"]`). See [Styling](/styling).

## Severity

The presets pick a severity per rule. Override it like any Oxlint rule, or switch a rule off:

```jsonc
"rules": {
  "systomic/tabular-nums": "error",
  "systomic/prefer-temporal": "off"
}
```

## Stylelint

Stylelint rules take the same options:

```js
// stylelint.config.mjs
export default {
  extends: ["systomic/configs/stylelint.mjs"],
  rules: {
    "systomic/animation-duration": [true, { limits: { default: 250 } }],
  },
};
```

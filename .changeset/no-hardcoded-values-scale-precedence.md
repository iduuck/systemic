---
"systomic": minor
---

`no-hardcoded-values`: names from `radii` and `fontSizes` now win over Tailwind's names for the same value (`rounded-[4px]` with `radii: { control: 4 }` is fixed to `rounded-control`, not `rounded-sm`). New `extendTailwind: false` option uses only the configured scales.

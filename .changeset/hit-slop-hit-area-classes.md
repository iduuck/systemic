---
"systomic": minor
---

`hit-slop`: count custom hit area utilities. A Tailwind v4 `@utility` (or a plain class) whose `::after` / `::before` has a negative inset now counts when its stylesheet is imported or listed in `settings.systomic.stylesheets`, and the new `hitAreaClasses` option (`{ "touch-hitbox": 8 }`, px per side) names such classes for Oxlint and Stylelint.

Stylesheet lookups now read a Tailwind v4 `@utility name { … }` as `.name` in source order, so the other rules that read stylesheets (`tabular-nums`, `origin-aware-scale`, `component-overrides`, `input-font-size`) also see classes defined that way.

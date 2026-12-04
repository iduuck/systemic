---
"systomic": minor
---

`hit-slop`: count custom hit area utilities. A Tailwind v4 `@utility` (or a plain class) whose `::after` / `::before` has a negative inset now counts when its stylesheet is imported or listed in `settings.systomic.stylesheets`, and the new `hitAreaClasses` option (`{ "touch-hitbox": 8 }`, px per side) names such classes for Oxlint and Stylelint.

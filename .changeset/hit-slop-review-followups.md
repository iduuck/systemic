---
"systomic": patch
---

`hit-slop`: a hit area class repeated in a class list applies once, so the repeat no longer replaces a larger `::after` area. Stylelint now lets unlayered CSS beat a later `@utility` (or `@layer`), as the cascade does, so an unlayered `::after { inset: 0 }` still reports.

---
"systomic": patch
---

`prefer-transition`: check shared class strings where they're used (`open && enter`), only let loop modifiers apply alongside the animation (not from the other branch of a ternary), match StyleX iteration counts to the same condition, report `animate-[a_300ms,b_2s_infinite]` for its finite part, skip shorthands that name no keyframes (`animation: none 200ms`, `animation: 200ms ease`), and in Stylelint follow which declaration or `@apply` wins, including `!important`.

---
"systomic": patch
---

`animation-duration` no longer reports looping animations whose `infinite` is set with `animation-iteration-count` (`animationIterationCount`) next to `animation` or `animation-duration`, in inline styles, StyleX and CSS. The count follows the cascade (last declaration wins, `!important` first, static spreads included), durations and counts are matched to the animations of `animation-name`, StyleX conditional counts loop only when every branch is `infinite`, and `infinite` inside a custom property name (`var(--infinite-count, 1)`) no longer counts as a loop. The suggestion (and the stylelint warning position) now points at the reported item when a list holds the same time twice.

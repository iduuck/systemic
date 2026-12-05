---
"systomic": minor
---

`required-parts`: a lowercase alternative names a prop that replaces a part when it is set on the component or anything below it. With `@systomic-parts PopoverTrigger|anchor PopoverContent` (or `[["MenuTrigger", "anchor"], "MenuContent"]` in the config), a menu or popover opened with `open` and placed by an `anchor` on its content or positioner no longer reports a missing trigger. `anchor={undefined}` doesn't count.

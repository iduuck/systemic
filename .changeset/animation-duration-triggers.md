---
"systomic": patch
---

`animation-duration`: triggers (`TooltipTrigger`, `Menu.Trigger`, `PopoverTrigger`, Headless UI's `MenuButton` …), the roots around them and their `render` props no longer get the overlay's limit; only the overlay's content does. Components imported directly from `react-aria-components`, where the trigger wraps the overlay, keep the overlay's limit.

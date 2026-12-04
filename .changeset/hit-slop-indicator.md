---
"systomic": patch
---

`hit-slop` no longer reports decorative parts like `Radio.Indicator` or `Checkbox.Indicator`, or a `Switch.Thumb` inside its `Switch.Root`: the control is the hit target. It now does report what `asChild` or `render` puts in place of a control or trigger (`<Switch.Root asChild><Switch.Thumb className="size-4" /></Switch.Root>`, `render={(props) => <span {...props} className="size-4" />}`), whatever its name, since that element takes the control's props.

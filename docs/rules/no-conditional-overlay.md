# `systemic/no-conditional-overlay`

[← All rules](../../README.md#rules)

| Category | Default | Stylelint |
| --- | --- | --- |
| Rule | `error` | no |

Overlays stay mounted and are opened through `open` / `onOpenChange`. Rendering them conditionally unmounts them on close, so they can't animate out, and focus isn't returned to the trigger.

```tsx
{confirming && <ConfirmDialog />}              // reported
<ConfirmDialog open={confirming} onOpenChange={setConfirming} />  // fine

function Details({ open }) {
  if (!open) return null;                      // reported
  return <Sheet open={open} />;
}
```

Reported:

- `cond && <Overlay />`, `cond ? <Overlay /> : null` (also inside a fragment), for roots and parts (`{open && <Dialog.Content />}` loses the exit animation too).
- Early returns that render nothing, before a component returns an overlay, when the condition reads the overlay's `open` value or something named like open state (`openStatePattern`: `is…`, `show…`, `…open`, `…visible`, `selected…`, `active…`, `editing…`).

Not reported:

- Feature gating: the overlay contains its own trigger (`{canEdit && <DropdownMenu.Root><DropdownMenu.Trigger />…}`).
- Picking an overlay: `isMobile ? <Drawer /> : <Dialog />`.
- Early returns on data (`if (!user) return null`).

What is an overlay: library roots and parts (`Dialog`, `AlertDialog.Root`, `Sheet`, `Drawer`, `Popover.Popup`, `DropdownMenu.Content`, `Tooltip`, `Select`, …), app components ending in `Dialog`, `Modal`, `Sheet`, `Drawer` or `Popover` (`ConfirmDialog`), names in `overlays`, and components annotated with `@systemic-overlay`:

```tsx
/** @systemic-overlay */
export function Confirm(props: ConfirmProps) {}
```

For `{open && <ConfirmDialog />}` with a plain identifier, a quick-fix renders it always with `open={open}`.

| Option | Default |
| --- | --- |
| `overlayPattern` | library overlay names and `…Dialog`/`…Modal`/`…Sheet`/`…Drawer`/`…Popover` |
| `overlays` | `[]` |
| `openStatePattern` | `(^is\|^show\|open\|visible\|shown\|^selected\|^active\|^editing)` |

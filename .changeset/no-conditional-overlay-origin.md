---
"systomic": minor
---

`no-conditional-overlay` follows app components into their definition: a component that returns an overlay together with its trigger (or opened by its own state) counts as feature gating, and overlays are recognized by origin (overlay libraries and local wrappers around them) instead of by name, so a local `HoverCard` that isn't an overlay is no longer reported. A configured `overlayPattern` now replaces the built-in names for library imports too, so it can leave library overlays out; use `overlays` to add names. Local overlays built without a library count when they return `role="dialog"`/`aria-modal`, or a portal under an overlay name; annotate others with `@systomic-overlay`.

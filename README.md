# systemic

Oxlint rules (JS plugin) that keep UI code aligned with the design system.

All rules use the `system-` prefix.

## Categories

- **Rules:** violations of the design-system contract, such as overrides that a component does not allow, unanimated icon swaps, or `focus:` instead of `focus-visible:`. Default severity is `error` or `warn`.
- **Suggestions:** good practice that is not strictly part of the design system, such as `h-screen` → `h-dvh`. Always `warn`, never failing CI.

Status: work in progress.

// Stylelint preset: the CSS counterparts of the Oxlint rules.
// Usage: `export default { extends: ["systemic/configs/stylelint.mjs"] }`
import plugins from "../src/stylelint/index.ts";

export default {
  plugins,
  rules: {
    "systemic/focus-visible": true,
    "systemic/origin-aware-scale": true,
    "systemic/input-font-size": [true, { severity: "warning" }],
    "systemic/animation-duration": [true, { severity: "warning" }],
    "systemic/dropdown-scroll-padding": [true, { severity: "warning" }],
    "systemic/concentric-radius": [true, { severity: "warning" }],
    "systemic/hit-slop": [true, { severity: "warning" }],
    // Suggestions: never fail CI.
    "systemic/max-blur": [true, { severity: "warning" }],
    "systemic/prefer-dvh": [true, { severity: "warning" }],
  },
};

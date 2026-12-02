// Stylelint preset: the CSS counterparts of the Oxlint rules.
// Usage: `export default { extends: ["systemic/configs/stylelint.mjs"] }`
import plugins from "../src/stylelint/index.ts";

export default {
  plugins,
  rules: {
    "system/focus-visible": true,
    "system/origin-aware-scale": true,
    "system/input-font-size": [true, { severity: "warning" }],
    // Suggestion: never fails CI.
    "system/prefer-dvh": [true, { severity: "warning" }],
  },
};

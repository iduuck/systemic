import { definePlugin } from "@oxlint/plugins";
import animatedIconSwap from "./rules/animated-icon-swap.ts";
import componentOverrides from "./rules/component-overrides.ts";
import focusVisible from "./rules/focus-visible.ts";
import inputFontSize from "./rules/input-font-size.ts";
import noConditionalOverlay from "./rules/no-conditional-overlay.ts";
import originAwareScale from "./rules/origin-aware-scale.ts";
import tabularNums from "./rules/tabular-nums.ts";
import preferDvh from "./suggestions/prefer-dvh.ts";

const plugin = definePlugin({
  meta: { name: "systemic" },
  rules: {
    "animated-icon-swap": animatedIconSwap,
    "component-overrides": componentOverrides,
    "focus-visible": focusVisible,
    "input-font-size": inputFontSize,
    "no-conditional-overlay": noConditionalOverlay,
    "origin-aware-scale": originAwareScale,
    "prefer-dvh": preferDvh,
    "tabular-nums": tabularNums,
  },
});

export default plugin;

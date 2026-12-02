import { definePlugin } from "@oxlint/plugins";
import animatedIconSwap from "./rules/animated-icon-swap.ts";
import componentOverrides from "./rules/component-overrides.ts";
import focusVisible from "./rules/focus-visible.ts";
import tabularNums from "./rules/tabular-nums.ts";
import preferDvh from "./suggestions/prefer-dvh.ts";

const plugin = definePlugin({
  meta: { name: "system" },
  rules: {
    "animated-icon-swap": animatedIconSwap,
    "component-overrides": componentOverrides,
    "focus-visible": focusVisible,
    "prefer-dvh": preferDvh,
    "tabular-nums": tabularNums,
  },
});

export default plugin;

import { definePlugin } from "@oxlint/plugins";
import animatedIconSwap from "./rules/animated-icon-swap.ts";
import focusVisible from "./rules/focus-visible.ts";

const plugin = definePlugin({
  meta: { name: "system" },
  rules: {
    "animated-icon-swap": animatedIconSwap,
    "focus-visible": focusVisible,
  },
});

export default plugin;

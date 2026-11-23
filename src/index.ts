import { definePlugin } from "@oxlint/plugins";
import focusVisible from "./rules/focus-visible.ts";

const plugin = definePlugin({
  meta: { name: "system" },
  rules: {
    "focus-visible": focusVisible,
  },
});

export default plugin;

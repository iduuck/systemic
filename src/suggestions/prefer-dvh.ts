import { defineRule } from "@oxlint/plugins";
import {
  type ClassOptions,
  classLoc,
  classVisitor,
  formatClass,
  replaceClassFix,
  splitClasses,
} from "../utils/classes.ts";

/** `100vh` utilities and their dynamic-viewport replacement. */
const REPLACEMENTS: Record<string, string> = {
  "h-screen": "h-dvh",
  "min-h-screen": "min-h-dvh",
  "max-h-screen": "max-h-dvh",
};

export default defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Suggest `dvh` over `screen` heights: `100vh` ignores mobile browser toolbars and cuts off content.",
    },
    hasSuggestions: true,
    messages: {
      preferDvh: "`{{ found }}` is taller than the visible area on mobile. Consider `{{ replacement }}`.",
      replace: "Replace with `{{ replacement }}`",
    },
    schema: [
      {
        type: "object",
        properties: {
          attributes: { type: "array", items: { type: "string" } },
          callees: { type: "array", items: { type: "string" } },
        },
        additionalProperties: false,
      },
    ],
  },
  create(context) {
    const options = (context.options[0] ?? {}) as ClassOptions;

    return classVisitor(context, options, (literal) => {
      for (const token of splitClasses(literal.value)) {
        const utility = REPLACEMENTS[token.utility];
        if (!utility || token.negative) continue;
        const replacement = formatClass({ ...token, utility });
        const fix = replaceClassFix(literal, token, replacement);
        context.report({
          messageId: "preferDvh",
          data: { found: token.raw, replacement },
          loc: classLoc(context, literal, token),
          suggest: fix ? [{ messageId: "replace", data: { replacement }, fix }] : [],
        });
      }
    });
  },
});

import { defineRule, type ESTree } from "@oxlint/plugins";
import {
  type ClassOptions,
  classLoc,
  classVisitor,
  formatClass,
  replaceClassFix,
  splitClasses,
} from "../utils/classes.ts";

interface Options extends ClassOptions {
  /** Elements where `focus:` is fine because they always show focus (text inputs). */
  ignoreElements?: string[];
}

const DEFAULT_IGNORE = ["input", "textarea", "select"];

/** `focus`, `group-focus`, `peer-focus`, optionally with a named group (`group-focus/item`). */
const FOCUS_VARIANT = /^((?:group|peer)-)?focus(\/.+)?$/;

function elementName(attribute: ESTree.JSXAttribute): string | null {
  const opening = attribute.parent;
  if (opening?.type !== "JSXOpeningElement") return null;
  const name = opening.name;
  return name.type === "JSXIdentifier" ? name.name : null;
}

export default defineRule({
  meta: {
    type: "problem",
    docs: {
      description: "Use `focus-visible:` instead of `focus:` so focus styles only show for keyboard users.",
    },
    fixable: "code",
    messages: {
      useFocusVisible: "`{{ found }}` styles mouse focus too. Use `{{ replacement }}`.",
    },
    schema: [
      {
        type: "object",
        properties: {
          ignoreElements: { type: "array", items: { type: "string" } },
          attributes: { type: "array", items: { type: "string" } },
          callees: { type: "array", items: { type: "string" } },
        },
        additionalProperties: false,
      },
    ],
  },
  create(context) {
    const options = (context.options[0] ?? {}) as Options;
    const ignore = options.ignoreElements ?? DEFAULT_IGNORE;

    return classVisitor(context, options, (literal, owner) => {
      if (owner.type === "JSXAttribute") {
        const element = elementName(owner);
        if (element && ignore.includes(element)) return;
      }
      for (const token of splitClasses(literal.value)) {
        if (!token.variants.some((variant) => FOCUS_VARIANT.test(variant))) continue;
        const replacement = formatClass({
          ...token,
          variants: token.variants.map((variant) =>
            variant.replace(FOCUS_VARIANT, (_, prefix = "", group = "") => `${prefix}focus-visible${group}`),
          ),
        });
        context.report({
          messageId: "useFocusVisible",
          data: { found: token.raw, replacement },
          loc: classLoc(context, literal, token),
          fix: replaceClassFix(literal, token, replacement),
        });
      }
    });
  },
});

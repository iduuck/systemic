import { defineRule, type ESTree, type Fixer } from "@oxlint/plugins";
import { type ClassOptions, DEFAULT_ATTRIBUTES, DEFAULT_CALLEES, classLiteralsOfAttribute, formatClass, splitClasses, type ClassToken } from "../utils/classes.ts";
import { categoryOfName, categoryOfRole } from "../utils/durations.ts";
import { DEFAULT_STYLE_ATTRIBUTES, type StyleOptions, StyleResolver, staticStyleValue, styleEntries } from "../utils/styles.ts";

interface Options extends ClassOptions, StyleOptions {
  /** Extra component names that are dropdown lists (`["PeoplePicker"]`). */
  components?: string[];
}

const OVERFLOW_CLASS = /^overflow(-y)?-(auto|scroll)$/;
const BLOCK_PADDING_CLASS = /^(p|py|pt|pb)-(.+)$/;
const SCROLL_PADDING_CLASS = /^scroll-(p|py|pt|pb)-/;
const ZERO = /^(0|0px|\[0(px)?\])$/;
const BLOCK_PADDING_STYLES = new Set(["padding", "paddingBlock", "paddingTop", "paddingBottom", "paddingBlockStart", "paddingBlockEnd"]);
const SCROLL_PADDING_STYLES = /^scrollPadding/;

function jsxName(name: ESTree.JSXElementName): string {
  switch (name.type) {
    case "JSXIdentifier":
      return name.name;
    case "JSXNamespacedName":
      return `${name.namespace.name}:${name.name.name}`;
    case "JSXMemberExpression":
      return `${jsxName(name.object as ESTree.JSXElementName)}.${name.property.name}`;
  }
}

function attributeNamed(element: ESTree.JSXOpeningElement, names: string[]): ESTree.JSXAttribute | null {
  for (const attribute of element.attributes) {
    if (attribute.type === "JSXAttribute" && attribute.name.type === "JSXIdentifier" && names.includes(attribute.name.name)) return attribute;
  }
  return null;
}

/** `p-1` to `scroll-py-1`, `md:pt-2` to `md:scroll-pt-2`. */
function scrollPaddingFor(token: ClassToken): string {
  const [, side, value] = BLOCK_PADDING_CLASS.exec(token.utility) as RegExpExecArray;
  const scrollSide = side === "p" ? "py" : (side as string);
  return formatClass({ ...token, utility: `scroll-${scrollSide}-${value}`, important: false });
}

export default defineRule({
  meta: {
    type: "suggestion",
    docs: {
      url: "https://github.com/iduuck/systomic/blob/main/docs/rules/dropdown-scroll-padding.md",
      description:
        "Scrolling dropdown lists (select, combobox, menu) with vertical padding need matching scroll padding, so items scrolled into view keep the gap to the edge.",
    },
    fixable: "code",
    messages: {
      missing:
        "`<{{ name }}>` scrolls and has `{{ padding }}`, but no scroll padding: an item scrolled into view with the keyboard sits flush against the edge. Add `{{ replacement }}`.",
    },
    schema: [
      {
        type: "object",
        properties: {
          components: { type: "array", items: { type: "string" } },
          attributes: { type: "array", items: { type: "string" } },
          callees: { type: "array", items: { type: "string" } },
          styleAttributes: { type: "array", items: { type: "string" } },
        },
        additionalProperties: false,
      },
    ],
  },
  create(context) {
    const options = (context.options[0] ?? {}) as Options;
    const attributes = options.attributes ?? DEFAULT_ATTRIBUTES;
    const callees = options.callees ?? DEFAULT_CALLEES;
    const styleAttributes = options.styleAttributes ?? DEFAULT_STYLE_ATTRIBUTES;
    const extra = new Set(options.components ?? []);
    const styles = new StyleResolver(context.sourceCode.ast as unknown as ESTree.Program);

    /** Own name or role decides; otherwise the nearest enclosing element or component with a category. */
    function isDropdown(node: ESTree.JSXElement): boolean {
      const categoryOfElement = (element: ESTree.JSXOpeningElement) => {
        const name = jsxName(element.name);
        if (extra.has(name)) return "dropdown";
        const role = attributeNamed(element, ["role"]);
        const roleValue = role?.value?.type === "Literal" && typeof role.value.value === "string" ? role.value.value : null;
        return categoryOfName(name) ?? (roleValue ? categoryOfRole(roleValue) : null);
      };
      const own = categoryOfElement(node.openingElement);
      if (own) return own === "dropdown";
      const ancestors = (context.sourceCode.getAncestors(node as never) as unknown as ESTree.Node[]).toReversed();
      for (const ancestor of ancestors) {
        let category: string | null = null;
        if (ancestor.type === "JSXElement") category = categoryOfElement(ancestor.openingElement);
        else if (ancestor.type === "FunctionDeclaration" && ancestor.id) category = extra.has(ancestor.id.name) ? "dropdown" : categoryOfName(ancestor.id.name);
        else if (ancestor.type === "VariableDeclarator" && ancestor.id.type === "Identifier") category = extra.has(ancestor.id.name) ? "dropdown" : categoryOfName(ancestor.id.name);
        if (category) return category === "dropdown";
      }
      return false;
    }

    return {
      JSXElement(node: ESTree.JSXElement) {
        const opening = node.openingElement;
        const classAttribute = attributeNamed(opening, attributes);
        const literals = classAttribute ? classLiteralsOfAttribute(context, classAttribute, callees) : [];
        const tokens = literals.flatMap((literal) => splitClasses(literal.value));
        const entries = styles.objectsOfElement(opening, styleAttributes).flatMap((object) => styleEntries(object));
        const styleValue = (entry: (typeof entries)[number]) => entry.values.map((value) => staticStyleValue(value)).find((value) => value !== null) ?? null;

        const scrolls =
          tokens.some((token) => OVERFLOW_CLASS.test(token.utility)) ||
          entries.some((entry) => (entry.name === "overflow" || entry.name === "overflowY") && /^(auto|scroll)\b/.test(styleValue(entry) ?? ""));
        if (!scrolls) return;
        const hasScrollPadding =
          tokens.some((token) => SCROLL_PADDING_CLASS.test(token.utility)) || entries.some((entry) => SCROLL_PADDING_STYLES.test(entry.name));
        if (hasScrollPadding) return;

        const paddingTokens = tokens.filter((token) => {
          const match = BLOCK_PADDING_CLASS.exec(token.utility);
          return match !== null && !ZERO.test(match[2] as string) && !token.negative;
        });
        const paddingStyle = entries.find((entry) => {
          if (!BLOCK_PADDING_STYLES.has(entry.name)) return false;
          const value = styleValue(entry);
          return value !== null && !/^0(px)?$/.test(value.trim());
        });
        if (paddingTokens.length === 0 && !paddingStyle) return;
        if (!isDropdown(node)) return;

        const name = jsxName(opening.name);
        if (paddingTokens.length > 0) {
          const replacement = paddingTokens.map(scrollPaddingFor).join(" ");
          // Append to a plain `className="..."` string.
          const value = classAttribute?.value;
          const fix =
            value?.type === "Literal" && typeof value.value === "string"
              ? (fixer: Fixer) => fixer.insertTextBeforeRange([value.end - 1, value.end - 1], ` ${replacement}`)
              : undefined;
          context.report({
            messageId: "missing",
            node: opening.name,
            data: { name, padding: paddingTokens.map((token) => token.raw).join(" "), replacement },
            fix,
          });
          return;
        }
        const entry = paddingStyle as (typeof entries)[number];
        const padding = styleValue(entry) as string;
        const numeric = entry.values[0]?.type === "Literal" && typeof entry.values[0].value === "number";
        // `padding: "4px 8px"`: the block padding is the first value.
        const block = entry.name === "padding" ? (padding.trim().split(/\s+/)[0] as string) : padding;
        context.report({
          messageId: "missing",
          node: opening.name,
          data: {
            name,
            padding: `${entry.name}: ${numeric ? padding : JSON.stringify(padding)}`,
            replacement: `scrollPaddingBlock: ${numeric ? block : JSON.stringify(block)}`,
          },
        });
      },
    };
  },
});

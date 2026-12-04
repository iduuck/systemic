import { defineRule, type ESTree, type Node } from "@oxlint/plugins";

interface Options {
  /** Components that animate text changes, for example Torph's `TextMorph`. */
  animatedWrappers?: string[];
  /** Also check `element.textContent = …` / `innerText` swaps in DOM scripts. */
  checkDom?: boolean;
}

const DEFAULT_ANIMATED_WRAPPERS = ["TextMorph"];
const TEXT_PROPERTIES = new Set(["textContent", "innerText"]);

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

function unwrapParens(node: ESTree.Expression): ESTree.Expression {
  return node.type === "ParenthesizedExpression" ? unwrapParens(node.expression) : node;
}

/** A string literal or a template literal without expressions, trimmed. `null` for anything else. */
function staticText(node: ESTree.Expression): string | null {
  const inner = unwrapParens(node);
  if (inner.type === "Literal" && typeof inner.value === "string") return inner.value.trim();
  if (inner.type === "TemplateLiteral" && inner.expressions.length === 0) return (inner.quasis[0]?.value.cooked ?? "").trim();
  return null;
}

/** Two different, non-empty static texts: a label that changes, for example `copied ? "Copied" : "Copy"`. */
function textSwap(node: ESTree.ConditionalExpression): [string, string] | null {
  const a = staticText(node.consequent);
  const b = staticText(node.alternate);
  return a && b && a !== b ? [a, b] : null;
}

const isFunction = (node: ESTree.Node | null | undefined) =>
  node?.type === "FunctionDeclaration" || node?.type === "FunctionExpression" || node?.type === "ArrowFunctionExpression";

export default defineRule({
  meta: {
    type: "suggestion",
    docs: {
      url: "https://github.com/iduuck/systomic/blob/main/docs/rules/animated-text-swap.md",
      description: "Suggest animating text that changes in place, for example a button label that turns from Copy into Copied.",
    },
    messages: {
      jsx: "The label swaps from `{{ a }}` to `{{ b }}` without animation, so the button jumps to the new width. Consider morphing it with {{ wrappers }}.",
      dom: "`{{ target }}.{{ property }}` swaps text without animation, so its box jumps to the new width. Consider morphing it with Torph: `new TextMorph({ element }).update(text)` from `torph`.",
    },
    schema: [
      {
        type: "object",
        properties: {
          animatedWrappers: { type: "array", items: { type: "string" } },
          checkDom: { type: "boolean" },
        },
        additionalProperties: false,
      },
    ],
  },
  create(context) {
    const options = (context.options[0] ?? {}) as Options;
    const wrappers = options.animatedWrappers ?? DEFAULT_ANIMATED_WRAPPERS;
    const checkDom = options.checkDom ?? true;

    /** `target.textContent = …` assignments, grouped by target source text and property. */
    const assignments = new Map<string, { node: ESTree.AssignmentExpression; scope: ESTree.Node | null; target: string; property: string }[]>();

    const ancestorsOf = (node: ESTree.Node) => context.sourceCode.getAncestors(node as Node) as unknown as ESTree.Node[];

    function nearestFunction(node: ESTree.Node): ESTree.Node | null {
      const ancestors = ancestorsOf(node);
      for (let i = ancestors.length - 1; i >= 0; i--) if (isFunction(ancestors[i])) return ancestors[i] as ESTree.Node;
      return null;
    }

    /** `outer` is `null` (top level) or a function that contains `node`. */
    const within = (node: ESTree.Node, outer: ESTree.Node | null) => outer === null || ancestorsOf(node).includes(outer);

    return {
      ConditionalExpression(node: ESTree.ConditionalExpression) {
        const swap = textSwap(node);
        if (!swap) return;

        const container = node.parent;
        if (container?.type !== "JSXExpressionContainer") return;
        if (container.parent?.type !== "JSXElement" && container.parent?.type !== "JSXFragment") return;

        for (const ancestor of ancestorsOf(node)) {
          if (ancestor.type === "JSXElement" && wrappers.includes(jsxName(ancestor.openingElement.name))) return;
        }

        context.report({
          messageId: "jsx",
          node,
          data: {
            a: swap[1],
            b: swap[0],
            wrappers: options.animatedWrappers
              ? wrappers.map((wrapper) => `\`<${wrapper}>\``).join(" or ")
              : "Torph (`<TextMorph>` from `torph/react`)",
          },
        });
      },

      AssignmentExpression(node: ESTree.AssignmentExpression) {
        if (!checkDom || node.operator !== "=") return;
        const left = node.left;
        if (left.type !== "MemberExpression" || left.computed || left.property.type !== "Identifier") return;
        if (!TEXT_PROPERTIES.has(left.property.name)) return;

        const target = context.sourceCode.getText(left.object as Node);
        const key = `${target}.${left.property.name}`;
        const list = assignments.get(key) ?? [];
        list.push({ node, scope: nearestFunction(node), target, property: left.property.name });
        assignments.set(key, list);
      },

      "Program:exit"() {
        for (const list of assignments.values()) {
          for (const entry of list) {
            // `cond ? "A" : "B"` in a function (handler, callback) swaps on its own. At the top level
            // it runs once on load (`isMac ? "⌘K" : "Ctrl K"`), which is not a visible swap.
            const right = unwrapParens(entry.node.right);
            const swapsItself = entry.scope !== null && right.type === "ConditionalExpression" && textSwap(right) !== null;
            // Two assignments to the same target, one within the other's function: set, then reset.
            const pairs = list.some(
              (other) => other !== entry && (within(other.node, entry.scope) || within(entry.node, other.scope)),
            );
            if (!swapsItself && !pairs) continue;
            context.report({ messageId: "dom", node: entry.node, data: { target: entry.target, property: entry.property } });
            break;
          }
        }
      },
    };
  },
});

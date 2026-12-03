import { defineRule, type ESTree, type Fixer, type Node } from "@oxlint/plugins";
import { currentModule, resolveSettings } from "../utils/classes.ts";
import { componentHasTag } from "../utils/components.ts";

interface Options {
  /** Regex for overlay component names (roots, parts and wrappers like `ConfirmDialog`). */
  overlayPattern?: string;
  /** Extra overlay component names. */
  overlays?: string[];
  /** Regex for names that look like open state, for `if (!open) return null`. */
  openStatePattern?: string;
}

/**
 * Library roots and parts (`Dialog`, `Dialog.Root`, `Dialog.Content`, `AlertDialogContent`, `Popover.Popup` …)
 * and app components named like overlays (`ConfirmDialog`, `EditUserSheet`).
 */
const DEFAULT_OVERLAY_PATTERN =
  "^(Dialog|AlertDialog|Sheet|Drawer|Modal|Popover|DropdownMenu|ContextMenu|Menubar|Tooltip|HoverCard|PreviewCard|Select|Combobox|CommandDialog)(\\.?(Root|Portal|Content|Popup|Positioner|Backdrop|Overlay))?$|[a-z0-9](Dialog|Modal|Sheet|Drawer|Popover)$";
const DEFAULT_OPEN_STATE = "(^is|^show|open|visible|shown|^selected|^active|^editing)";
const TAG = "@systomic-overlay";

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

function unwrap(node: ESTree.Node | null | undefined): ESTree.Node | null {
  let current = node ?? null;
  while (current && (current.type === "ParenthesizedExpression" || current.type === "TSAsExpression" || current.type === "TSNonNullExpression")) {
    current = current.expression;
  }
  return current;
}

function hasAttribute(element: ESTree.JSXElement, name: string): boolean {
  return element.openingElement.attributes.some(
    (attribute) => attribute.type === "JSXAttribute" && attribute.name.type === "JSXIdentifier" && attribute.name.name === name,
  );
}

/** Whether the subtree renders its own trigger: then the condition gates a feature, not the opening. */
function containsTrigger(node: ESTree.Node): boolean {
  if (node.type !== "JSXElement" && node.type !== "JSXFragment") return false;
  if (node.type === "JSXElement" && jsxName(node.openingElement.name).endsWith("Trigger")) return true;
  return node.children.some((child) => {
    if (child.type === "JSXExpressionContainer") {
      const expression = unwrap(child.expression as ESTree.Node);
      if (!expression) return false;
      if (expression.type === "LogicalExpression") return containsTrigger(unwrap(expression.right) as ESTree.Node);
      if (expression.type === "ConditionalExpression") {
        return containsTrigger(unwrap(expression.consequent) as ESTree.Node) || containsTrigger(unwrap(expression.alternate) as ESTree.Node);
      }
      return containsTrigger(expression);
    }
    return containsTrigger(child as ESTree.Node);
  });
}

/** Identifiers read in an expression. */
function identifiers(node: ESTree.Node | null | undefined, out: string[] = []): string[] {
  if (!node) return out;
  switch (node.type) {
    case "Identifier":
      out.push(node.name);
      break;
    case "UnaryExpression":
      identifiers(node.argument, out);
      break;
    case "LogicalExpression":
    case "BinaryExpression":
      identifiers(node.left as ESTree.Node, out);
      identifiers(node.right, out);
      break;
    case "MemberExpression":
      identifiers(node.object, out);
      if (!node.computed && node.property.type === "Identifier") out.push(node.property.name);
      break;
    case "CallExpression":
      identifiers(node.callee as ESTree.Node, out);
      break;
    case "ParenthesizedExpression":
    case "TSNonNullExpression":
      identifiers(node.expression, out);
      break;
    default:
      break;
  }
  return out;
}

/** `return null`, `return`, `return false`, `return <></>` — renders nothing. */
function returnsNothing(statement: ESTree.Node | null | undefined): boolean {
  if (!statement) return false;
  if (statement.type === "BlockStatement") return statement.body.length === 1 && returnsNothing(statement.body[0]);
  if (statement.type !== "ReturnStatement") return false;
  const argument = unwrap(statement.argument as ESTree.Node | null);
  if (!argument) return true;
  if (argument.type === "Literal") return argument.value === null || argument.value === false;
  if (argument.type === "Identifier") return argument.name === "undefined";
  return argument.type === "JSXFragment" && argument.children.every((child) => child.type === "JSXText" && child.value.trim() === "");
}

export default defineRule({
  meta: {
    type: "problem",
    docs: {
      url: "https://github.com/iduuck/systomic/blob/main/docs/rules/no-conditional-overlay.md",
      description:
        "Dialogs, sheets, popovers and menus stay mounted and open through `open`, instead of being rendered conditionally, so they can animate out and restore focus.",
    },
    hasSuggestions: true,
    messages: {
      conditional:
        "`<{{ name }}>` is rendered conditionally, so it can't animate out or return focus. Always render it and pass the condition to `open` (with `onOpenChange`).",
      earlyReturn:
        "This early return unmounts `<{{ name }}>` instead of closing it. Always render it and pass the condition to `open` (with `onOpenChange`).",
      useOpen: "Always render it and pass `{{ condition }}` to `open`",
    },
    schema: [
      {
        type: "object",
        properties: {
          overlayPattern: { type: "string" },
          overlays: { type: "array", items: { type: "string" } },
          openStatePattern: { type: "string" },
        },
        additionalProperties: false,
      },
    ],
  },
  create(context) {
    const options = (context.options[0] ?? {}) as Options;
    const pattern = new RegExp(options.overlayPattern ?? DEFAULT_OVERLAY_PATTERN);
    const extra = new Set(options.overlays ?? []);
    const openState = new RegExp(options.openStatePattern ?? DEFAULT_OPEN_STATE, "i");
    const settings = resolveSettings(context);
    const tagged = new Map<string, boolean>();

    function isOverlayName(name: string): boolean {
      if (extra.has(name) || pattern.test(name)) return true;
      if (!/^[A-Z]/.test(name) || name.includes(".")) return false;
      let result = tagged.get(name);
      if (result === undefined) {
        result = componentHasTag(currentModule(context), name, TAG, settings);
        tagged.set(name, result);
      }
      return result;
    }

    /** The overlay element a branch renders: the element itself or a direct child of a fragment. */
    function overlayIn(node: ESTree.Node | null | undefined): ESTree.JSXElement | null {
      const branch = unwrap(node);
      if (!branch) return null;
      if (branch.type === "JSXElement") return isOverlayName(jsxName(branch.openingElement.name)) ? branch : null;
      if (branch.type === "JSXFragment") {
        for (const child of branch.children) {
          const found = child.type === "JSXElement" ? overlayIn(child as ESTree.Node) : null;
          if (found) return found;
        }
      }
      return null;
    }

    function inJsx(node: ESTree.Node): boolean {
      const parent = node.parent as ESTree.Node | undefined;
      return parent?.type === "JSXExpressionContainer" || parent?.type === "ParenthesizedExpression" || parent?.type === "ReturnStatement" || parent?.type === "ArrowFunctionExpression";
    }

    function reportConditional(node: ESTree.Node, overlay: ESTree.JSXElement, condition: ESTree.Node | null) {
      const name = jsxName(overlay.openingElement.name);
      const suggest = [];
      const container = node.parent as ESTree.Node | undefined;
      if (
        condition?.type === "Identifier" &&
        // Parts (`Dialog.Content`) are opened by their root; only roots and app components take `open`.
        !/(Portal|Content|Popup|Positioner|Backdrop|Overlay)$/.test(name) &&
        !hasAttribute(overlay, "open") &&
        unwrap((node as ESTree.LogicalExpression).right) === overlay &&
        container?.type === "JSXExpressionContainer"
      ) {
        const text = context.sourceCode.getText(overlay as Node);
        const nameEnd = overlay.openingElement.name.end - overlay.start;
        const replacement = `${text.slice(0, nameEnd)} open={${condition.name}}${text.slice(nameEnd)}`;
        suggest.push({
          messageId: "useOpen",
          data: { condition: condition.name },
          fix: (fixer: Fixer) => fixer.replaceText(container as Node, replacement),
        });
      }
      context.report({ messageId: "conditional", node, data: { name }, suggest });
    }

    function checkFunction(fn: ESTree.Function | ESTree.ArrowFunctionExpression) {
      const body = fn.body as ESTree.Node | null;
      if (body?.type !== "BlockStatement") return;
      const last = [...body.body].reverse().find((statement) => statement.type === "ReturnStatement") as ESTree.ReturnStatement | undefined;
      const overlay = last ? overlayIn(last.argument as ESTree.Node | null) : null;
      if (!overlay || containsTrigger(overlay)) return;
      const openAttribute = overlay.openingElement.attributes.find(
        (attribute): attribute is ESTree.JSXAttribute =>
          attribute.type === "JSXAttribute" && attribute.name.type === "JSXIdentifier" && attribute.name.name === "open",
      );
      const openNames =
        openAttribute?.value?.type === "JSXExpressionContainer" ? identifiers(openAttribute.value.expression as ESTree.Node) : [];
      for (const statement of body.body) {
        if (statement === last) break;
        if (statement.type !== "IfStatement" || !returnsNothing(statement.consequent as ESTree.Node)) continue;
        const names = identifiers(statement.test);
        if (names.some((name) => openNames.includes(name) || openState.test(name))) {
          context.report({ messageId: "earlyReturn", node: statement, data: { name: jsxName(overlay.openingElement.name) } });
        }
      }
    }

    return {
      LogicalExpression(node: ESTree.LogicalExpression) {
        if (node.operator !== "&&" || !inJsx(node)) return;
        const overlay = overlayIn(node.right);
        if (overlay && !containsTrigger(overlay)) reportConditional(node, overlay, unwrap(node.left));
      },
      ConditionalExpression(node: ESTree.ConditionalExpression) {
        if (!inJsx(node)) return;
        const consequent = overlayIn(node.consequent);
        const alternate = overlayIn(node.alternate);
        // `isMobile ? <Drawer /> : <Dialog />` picks an overlay, it doesn't open one.
        if (consequent && alternate) return;
        const overlay = consequent ?? alternate;
        if (overlay && !containsTrigger(overlay)) reportConditional(node, overlay, null);
      },
      FunctionDeclaration: checkFunction,
      FunctionExpression: checkFunction,
      ArrowFunctionExpression: checkFunction,
    };
  },
});

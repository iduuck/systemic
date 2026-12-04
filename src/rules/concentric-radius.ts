import { defineRule, type ESTree, type Fixer, type Node } from "@oxlint/plugins";
import {
  type ClassLiteral,
  type ClassOptions,
  DEFAULT_ATTRIBUTES,
  DEFAULT_CALLEES,
  classLiteralsOfAttribute,
  classLoc,
  formatClass,
  replaceClassFix,
  splitClasses,
} from "../utils/classes.ts";
import { fileMatches } from "../utils/files.ts";
import {
  type Box,
  type ConcentricCheck,
  type Scales,
  TAILWIND_RADII,
  applyClasses,
  applyDeclaration,
  concentricCheck,
  emptyBox,
  formatPx,
  parseRadiusClass,
} from "../utils/radius.ts";
import { DEFAULT_STYLE_ATTRIBUTES, type StyleOptions, StyleResolver, propertyKey, staticStyleValue, toCamelCase } from "../utils/styles.ts";

interface Options extends ClassOptions, StyleOptions {
  /** px per spacing step (`p-1`). Default `4`. */
  spacing?: number;
  /** Radius scale, merged over Tailwind's (`{ "card": 14 }` to `rounded-card`). */
  radii?: Record<string, number>;
  /** Files to skip, globs relative to the package root. */
  ignore?: string[];
}

const RADIUS_STYLES = /^border(TopLeft|TopRight|BottomLeft|BottomRight|StartStart|StartEnd|EndStart|EndEnd)?Radius$/;

function attributeNamed(element: ESTree.JSXOpeningElement, names: string[]): ESTree.JSXAttribute | null {
  for (const attribute of element.attributes) {
    if (attribute.type === "JSXAttribute" && attribute.name.type === "JSXIdentifier" && names.includes(attribute.name.name)) return attribute;
  }
  return null;
}

/** JSX an expression renders: `cond && <X />`, `a ? <X /> : <Y />`, `items.map((i) => <X />)`. */
function renderedJsx(node: ESTree.Node | null | undefined, out: ESTree.JSXElement[]) {
  if (!node) return;
  switch (node.type) {
    case "JSXElement":
      out.push(node);
      break;
    case "JSXFragment":
      for (const child of node.children) childElements(child, out);
      break;
    case "ParenthesizedExpression":
      renderedJsx(node.expression, out);
      break;
    case "LogicalExpression":
      renderedJsx(node.right, out);
      break;
    case "ConditionalExpression":
      renderedJsx(node.consequent, out);
      renderedJsx(node.alternate, out);
      break;
    case "CallExpression": {
      const callee = node.callee;
      const isMap = callee.type === "MemberExpression" && callee.property.type === "Identifier" && callee.property.name === "map";
      const callback = node.arguments[0];
      if (!isMap || !callback || (callback.type !== "ArrowFunctionExpression" && callback.type !== "FunctionExpression")) break;
      const body = callback.body as ESTree.Node | null;
      if (!body) break;
      if (body.type !== "BlockStatement") renderedJsx(body, out);
      else for (const statement of body.body) if (statement.type === "ReturnStatement") renderedJsx(statement.argument, out);
      break;
    }
    default:
      break;
  }
}

function childElements(child: ESTree.JSXElement["children"][number], out: ESTree.JSXElement[]) {
  if (child.type === "JSXElement" || child.type === "JSXFragment") renderedJsx(child, out);
  else if (child.type === "JSXExpressionContainer" && child.expression.type !== "JSXEmptyExpression") renderedJsx(child.expression as ESTree.Node, out);
}

/** Static declarations of a style object; StyleX conditional values use their `default`. */
function declarations(object: ESTree.ObjectExpression): { name: string; value: ESTree.Node }[] {
  const out: { name: string; value: ESTree.Node }[] = [];
  for (const property of object.properties) {
    const key = propertyKey(property);
    if (!key || property.type !== "Property" || /^[:@]/.test(key)) continue;
    let value = property.value as ESTree.Node;
    if (value.type === "ObjectExpression") {
      const fallback = value.properties.find((p) => propertyKey(p) === "default");
      if (!fallback || fallback.type !== "Property") continue;
      value = fallback.value as ESTree.Node;
    }
    out.push({ name: toCamelCase(key), value });
  }
  return out;
}

const literalValue = (node: ESTree.Node): string | number | null =>
  node.type === "Literal" && typeof node.value === "number" ? node.value : staticStyleValue(node);

export default defineRule({
  meta: {
    type: "suggestion",
    docs: {
      url: "https://github.com/iduuck/systomic/blob/main/docs/rules/concentric-radius.md",
      description: "Nested rounded corners stay concentric: the inner radius is the outer radius minus the padding (and border) between them.",
    },
    hasSuggestions: true,
    messages: {
      notConcentric:
        "`{{ found }}` is {{ px }}, but its parent's corners are {{ outer }} with {{ inset }} of padding: a concentric inner radius is {{ outer }} − {{ inset }} = {{ expected }}. Use `{{ replacement }}`.",
      replace: "Use `{{ replacement }}`",
    },
    schema: [
      {
        type: "object",
        properties: {
          spacing: { type: "number" },
          radii: { type: "object", additionalProperties: { type: "number" } },
          ignore: { type: "array", items: { type: "string" } },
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
    if (fileMatches(context, options.ignore)) return {};
    const scales: Scales = { spacing: options.spacing ?? 4, radii: { ...TAILWIND_RADII, ...options.radii } };
    const attributes = options.attributes ?? DEFAULT_ATTRIBUTES;
    const callees = options.callees ?? DEFAULT_CALLEES;
    const styleAttributes = options.styleAttributes ?? DEFAULT_STYLE_ATTRIBUTES;
    const styles = new StyleResolver(context.sourceCode.ast as unknown as ESTree.Program);
    const reported = new Set<ESTree.Node>();

    function literalsOf(element: ESTree.JSXOpeningElement): ClassLiteral[] {
      const attribute = attributeNamed(element, attributes);
      if (!attribute) return [];
      return classLiteralsOfAttribute(context, attribute, callees, { sameFileOnly: true }).filter((literal) => !literal.foreign);
    }

    function boxOf(element: ESTree.JSXOpeningElement): Box {
      const box = applyClasses(emptyBox(), literalsOf(element).flatMap((literal) => splitClasses(literal.value)), scales);
      for (const object of styles.objectsOfElement(element, styleAttributes)) {
        for (const { name, value } of declarations(object)) {
          const raw = literalValue(value);
          if (raw === null) {
            if (name === "borderRadius") box.radius = null;
            continue;
          }
          applyDeclaration(box, name, raw, `${name}: ${context.sourceCode.getText(value as Node)}`);
        }
      }
      return box;
    }

    function report(found: string, px: number, check: ConcentricCheck, replacement: string, target: { loc: ESTree.Node["loc"] } | { node: ESTree.Node }, fix: ((fixer: Fixer) => unknown) | undefined) {
      context.report({
        messageId: "notConcentric",
        data: { found, px: formatPx(px), outer: formatPx(check.outer), inset: formatPx(check.inset), expected: formatPx(check.expected), replacement },
        ...target,
        suggest: fix ? [{ messageId: "replace", data: { replacement }, fix: fix as never }] : [],
      } as never);
    }

    function checkChild(element: ESTree.JSXOpeningElement, check: ConcentricCheck) {
      const passes = (px: number | null) => px === null || px <= 0 || !Number.isFinite(px) || check.accepted.includes(px);
      for (const literal of literalsOf(element)) {
        if (reported.has(literal.node)) continue;
        for (const token of splitClasses(literal.value)) {
          if (token.variants.length > 0) continue;
          const radius = parseRadiusClass(token.utility, scales);
          if (!radius || passes(radius.px)) continue;
          reported.add(literal.node);
          const value = check.name ?? `[${formatPx(check.expected)}]`;
          const replacement = formatClass({ ...token, utility: radius.corner ? `rounded-${radius.corner}-${value}` : `rounded-${value}` });
          report(token.raw, radius.px as number, check, replacement, { loc: classLoc(context, literal, token) }, replaceClassFix(literal, token, replacement));
        }
      }
      for (const object of styles.objectsOfElement(element, styleAttributes)) {
        for (const { name, value } of declarations(object)) {
          if (!RADIUS_STYLES.test(name) || reported.has(value)) continue;
          const raw = literalValue(value);
          if (raw === null) continue;
          const box = applyDeclaration(emptyBox(), "borderRadius", raw, name);
          if (passes(box.radius)) continue;
          reported.add(value);
          const numeric = typeof raw === "number";
          const text = numeric ? String(check.expected) : JSON.stringify(formatPx(check.expected));
          const fix = value.type === "Literal" ? (fixer: Fixer) => fixer.replaceText(value as Node, text) : undefined;
          report(`${name}: ${context.sourceCode.getText(value as Node)}`, box.radius as number, check, `${name}: ${text}`, { node: value }, fix);
        }
      }
    }

    return {
      JSXElement(node: ESTree.JSXElement) {
        const children: ESTree.JSXElement[] = [];
        for (const child of node.children) childElements(child, children);
        if (children.length === 0) return;
        const check = concentricCheck(boxOf(node.openingElement), scales);
        if (!check) return;
        for (const child of children) checkChild(child.openingElement, check);
      },
    };
  },
});

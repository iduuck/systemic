import type { Context, ESTree, Fixer, Node } from "@oxlint/plugins";

/** JSX attributes whose value is a class string. */
export const DEFAULT_ATTRIBUTES = ["className", "class"];

/** Helpers whose arguments are class strings (`cn("p-2", cond && "mt-2")`). */
export const DEFAULT_CALLEES = ["cn", "clsx", "cx", "classnames", "twMerge", "twJoin", "cva", "tv"];

export interface ClassOptions {
  attributes?: string[];
  callees?: string[];
}

/** A string in the source that holds one or more classes. */
export interface ClassLiteral {
  node: ESTree.StringLiteral | ESTree.TemplateElement;
  /** The string as written between the quotes / template delimiters. */
  value: string;
  /** Absolute offset of `value[0]` in the file, or `null` if the raw text differs (escapes). */
  valueStart: number | null;
}

/** One class inside a `ClassLiteral`. */
export interface ClassToken {
  /** Full class as written, e.g. `md:hover:-mt-2!`. */
  raw: string;
  /** Offset of the class inside `ClassLiteral.value`. */
  offset: number;
  /** Variant segments, e.g. `["md", "hover"]`. */
  variants: string[];
  /** Utility without variants, `!` and leading `-`, e.g. `mt-2`. */
  utility: string;
  important: boolean;
  negative: boolean;
}

/** Split a class string into classes with their offsets. */
export function splitClasses(value: string): ClassToken[] {
  const tokens: ClassToken[] = [];
  for (const match of value.matchAll(/\S+/g)) {
    tokens.push(parseClass(match[0], match.index));
  }
  return tokens;
}

/** Parse one class into variants and utility. Colons inside `[...]` or `(...)` don't split. */
export function parseClass(raw: string, offset = 0): ClassToken {
  const segments: string[] = [];
  let depth = 0;
  let current = "";
  for (const char of raw) {
    if (char === "[" || char === "(") depth++;
    else if (char === "]" || char === ")") depth = Math.max(0, depth - 1);
    if (char === ":" && depth === 0) {
      segments.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  let utility = current;
  let important = false;
  if (utility.startsWith("!")) {
    important = true;
    utility = utility.slice(1);
  } else if (utility.endsWith("!")) {
    important = true;
    utility = utility.slice(0, -1);
  }
  let negative = false;
  if (utility.startsWith("-")) {
    negative = true;
    utility = utility.slice(1);
  }
  return { raw, offset, variants: segments, utility, important, negative };
}

function unwrap(node: ESTree.Expression): ESTree.Expression {
  let current: ESTree.Expression = node;
  while (
    current.type === "TSAsExpression" ||
    current.type === "TSSatisfiesExpression" ||
    current.type === "TSNonNullExpression" ||
    current.type === "ParenthesizedExpression"
  ) {
    current = current.expression;
  }
  return current;
}

function calleeName(node: ESTree.CallExpression): string | null {
  const callee = node.callee;
  if (callee.type === "Identifier") return callee.name;
  if (callee.type === "MemberExpression" && callee.property.type === "Identifier") {
    return callee.property.name;
  }
  return null;
}

function literalFor(context: Context, node: ESTree.StringLiteral | ESTree.TemplateElement): ClassLiteral {
  const text = context.sourceCode.text.slice(node.start, node.end);
  if (node.type === "Literal") {
    const inner = text.slice(1, -1);
    return { node, value: node.value, valueStart: inner === node.value ? node.start + 1 : null };
  }
  const raw = node.value.raw;
  let valueStart: number | null = null;
  // Depending on the AST flavour, a template element's range may include the delimiters.
  if (text === raw) valueStart = node.start;
  else if (text.slice(1, 1 + raw.length) === raw) valueStart = node.start + 1;
  return { node, value: node.value.cooked ?? raw, valueStart: node.value.cooked === raw ? valueStart : null };
}

/** Collect every string that statically ends up as a class in `node`. */
export function collectClassLiterals(
  context: Context,
  node: ESTree.Expression | ESTree.SpreadElement | null | undefined,
  callees: string[],
  out: ClassLiteral[] = [],
): ClassLiteral[] {
  if (!node) return out;
  if (node.type === "SpreadElement") return collectClassLiterals(context, node.argument, callees, out);
  const expr = unwrap(node);
  switch (expr.type) {
    case "Literal":
      if (typeof expr.value === "string") out.push(literalFor(context, expr as ESTree.StringLiteral));
      break;
    case "TemplateLiteral":
      for (const quasi of expr.quasis) out.push(literalFor(context, quasi));
      for (const inner of expr.expressions) collectClassLiterals(context, inner, callees, out);
      break;
    case "ConditionalExpression":
      collectClassLiterals(context, expr.consequent, callees, out);
      collectClassLiterals(context, expr.alternate, callees, out);
      break;
    case "LogicalExpression":
      collectClassLiterals(context, expr.left, callees, out);
      collectClassLiterals(context, expr.right, callees, out);
      break;
    case "ArrayExpression":
      for (const element of expr.elements) {
        if (element) collectClassLiterals(context, element, callees, out);
      }
      break;
    case "ObjectExpression":
      for (const property of expr.properties) {
        if (property.type === "SpreadElement") {
          collectClassLiterals(context, property.argument, callees, out);
          continue;
        }
        if (property.key.type === "Literal" && typeof property.key.value === "string") {
          out.push(literalFor(context, property.key as ESTree.StringLiteral));
        }
        collectClassLiterals(context, property.value as ESTree.Expression, callees, out);
      }
      break;
    case "CallExpression": {
      const name = calleeName(expr);
      if (name && callees.includes(name)) {
        for (const arg of expr.arguments) collectClassLiterals(context, arg as ESTree.Expression, callees, out);
      }
      break;
    }
    default:
      break;
  }
  return out;
}

function attributeName(node: ESTree.JSXAttribute): string {
  return node.name.type === "JSXIdentifier" ? node.name.name : `${node.name.namespace.name}:${node.name.name.name}`;
}

/** Class strings of one JSX attribute, or `[]` if the attribute is not a class attribute. */
export function classLiteralsOfAttribute(
  context: Context,
  node: ESTree.JSXAttribute,
  callees: string[],
): ClassLiteral[] {
  const value = node.value;
  if (!value) return [];
  if (value.type === "Literal") return collectClassLiterals(context, value as ESTree.StringLiteral, callees);
  if (value.type === "JSXExpressionContainer" && value.expression.type !== "JSXEmptyExpression") {
    return collectClassLiterals(context, value.expression, callees);
  }
  return [];
}

/**
 * Build a visitor that calls `onLiteral` for every class string in the file:
 * class attributes (`className="..."`) and class helpers (`cn(...)`) outside of them.
 */
export function classVisitor(
  context: Context,
  options: ClassOptions,
  onLiteral: (literal: ClassLiteral, owner: ESTree.JSXAttribute | ESTree.CallExpression) => void,
) {
  const attributes = options.attributes ?? DEFAULT_ATTRIBUTES;
  const callees = options.callees ?? DEFAULT_CALLEES;
  return {
    JSXAttribute(node: ESTree.JSXAttribute) {
      if (!attributes.includes(attributeName(node))) return;
      for (const literal of classLiteralsOfAttribute(context, node, callees)) onLiteral(literal, node);
    },
    CallExpression(node: ESTree.CallExpression) {
      const name = calleeName(node);
      if (!name || !callees.includes(name)) return;
      const ancestors = context.sourceCode.getAncestors(node as Node) as unknown as ESTree.Node[];
      const insideHandled = ancestors.some(
        (ancestor) =>
          (ancestor.type === "JSXAttribute" && attributes.includes(attributeName(ancestor))) ||
          (ancestor.type === "CallExpression" && callees.includes(calleeName(ancestor) ?? "")),
      );
      if (insideHandled) return;
      for (const arg of node.arguments) {
        for (const literal of collectClassLiterals(context, arg as ESTree.Expression, callees)) onLiteral(literal, node);
      }
    },
  };
}

/** Source location of one class inside a literal (falls back to the whole literal). */
export function classLoc(context: Context, literal: ClassLiteral, token: ClassToken) {
  if (literal.valueStart === null) return literal.node.loc;
  const start = literal.valueStart + token.offset;
  const { sourceCode } = context;
  return {
    start: sourceCode.getLocFromIndex(start),
    end: sourceCode.getLocFromIndex(start + token.raw.length),
  };
}

/** Fix that replaces one class inside a literal, or `undefined` if the literal can't be rewritten safely. */
export function replaceClassFix(literal: ClassLiteral, token: ClassToken, replacement: string) {
  if (literal.valueStart === null) return undefined;
  const start = literal.valueStart + token.offset;
  return (fixer: Fixer) => fixer.replaceTextRange([start, start + token.raw.length], replacement);
}

/** Rebuild a class from its parts. */
export function formatClass(token: Pick<ClassToken, "variants" | "utility" | "important" | "negative">): string {
  const utility = `${token.negative ? "-" : ""}${token.utility}${token.important ? "!" : ""}`;
  return [...token.variants, utility].join(":");
}

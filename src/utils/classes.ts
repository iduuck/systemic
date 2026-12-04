import type { Context, ESTree, Fixer, Node, Scope } from "@oxlint/plugins";
import { type Found, findImported, findLocal, type ParsedModule, type ResolveSettings } from "./modules.ts";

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
  /** Absolute offset of `value[0]` in the linted file, or `null` if it can't be rewritten (escapes, other file). */
  valueStart: number | null;
  /** For strings reached through a reference (`className={classes}`): that reference in the linted file. */
  via?: ESTree.Node;
  /** Set when the string lives in another file. */
  foreign?: { file: string };
}

/** One class inside a `ClassLiteral`. */
export interface ClassToken {
  /** Full class as written, for example `md:hover:-mt-2!`. */
  raw: string;
  /** Offset of the class inside `ClassLiteral.value`. */
  offset: number;
  /** Variant segments, for example `["md", "hover"]`. */
  variants: string[];
  /** Utility without variants, `!` and leading `-`, for example `mt-2`. */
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

function literalFor(
  text: string,
  node: ESTree.StringLiteral | ESTree.TemplateElement,
  walk: Walk,
): ClassLiteral {
  const raw = text.slice(node.start, node.end);
  let value: string;
  let valueStart: number | null = null;
  if (node.type === "Literal") {
    value = node.value;
    if (raw.slice(1, -1) === value) valueStart = node.start + 1;
  } else {
    const rawValue = node.value.raw;
    value = node.value.cooked ?? rawValue;
    // Depending on the AST flavour, a template element's range may include the delimiters.
    if (node.value.cooked === rawValue) {
      if (raw === rawValue) valueStart = node.start;
      else if (raw.slice(1, 1 + rawValue.length) === rawValue) valueStart = node.start + 1;
    }
  }
  if (walk.module) {
    return { node, value, valueStart: null, via: walk.via ?? undefined, foreign: { file: walk.module.file } };
  }
  return { node, value, valueStart, via: walk.via ?? undefined };
}

/** State while collecting class strings, possibly through references into other files. */
interface Walk {
  context: Context;
  callees: string[];
  /** Whether to follow identifiers, cva/tv definitions and object maps. */
  resolve: boolean;
  /** Only follow references inside the current file. */
  sameFileOnly: boolean;
  /** Module the nodes belong to; `null` is the file being linted. */
  module: ParsedModule | null;
  /** First reference in the linted file that led to a resolved literal. */
  via: ESTree.Node | null;
  depth: number;
  seen: Set<ESTree.Node>;
  out: ClassLiteral[];
}

const MAX_DEPTH = 8;
const currentModules = new Map<string, ParsedModule>();

/** The linted file as a `ParsedModule`, for module-level lookups. */
export function currentModule(context: Context): ParsedModule {
  const cached = currentModules.get(context.filename);
  if (cached && cached.text === context.sourceCode.text) return cached;
  const module: ParsedModule = {
    file: context.filename,
    text: context.sourceCode.text,
    program: context.sourceCode.ast as unknown as ESTree.Program,
    comments: context.sourceCode.getAllComments(),
  };
  currentModules.set(context.filename, module);
  return module;
}

export function resolveSettings(context: Context): ResolveSettings {
  return ((context.settings as Record<string, unknown>).systomic ?? {}) as ResolveSettings;
}

/** What a name refers to: the node initializing it and the module that node lives in. */
interface Target {
  node: ESTree.Node;
  module: ParsedModule | null;
}

function targetOfFound(found: Found, current: ParsedModule): Target | null {
  const module = found.module === current ? null : found.module;
  const node = found.node;
  if (node.type === "VariableDeclarator") return node.init ? { node: node.init, module } : null;
  if (node.type === "FunctionDeclaration") return { node, module };
  return null;
}

/** Resolve an identifier to what initializes it (const declarations, functions, imports). */
function resolveName(walk: Walk, identifier: ESTree.IdentifierReference): Target | null {
  const { context } = walk;
  const current = currentModule(context);
  if (walk.module) {
    // Other files: module-level declarations and their imports.
    const found = findLocal(walk.module, identifier.name) ?? (walk.sameFileOnly ? null : findImported(walk.module, identifier.name, resolveSettings(context)));
    return found ? targetOfFound(found, current) : null;
  }
  let scope: Scope | null = context.sourceCode.getScope(identifier as unknown as Parameters<Context["sourceCode"]["getScope"]>[0]);
  while (scope) {
    const variable = scope.set.get(identifier.name);
    if (variable) {
      const def = variable.defs[0];
      if (!def) return null;
      if (def.type === "Variable") {
        const declarator = def.node as unknown as ESTree.VariableDeclarator;
        const declaration = def.parent as unknown as ESTree.VariableDeclaration | null;
        if (declarator.id.type !== "Identifier" || declaration?.kind !== "const" || !declarator.init) return null;
        return { node: declarator.init, module: null };
      }
      if (def.type === "FunctionName") return { node: def.node as unknown as ESTree.Node, module: null };
      if (def.type === "ImportBinding" && !walk.sameFileOnly) {
        const found = findImported(current, identifier.name, resolveSettings(context));
        return found ? targetOfFound(found, current) : null;
      }
      return null;
    }
    scope = scope.upper;
  }
  return null;
}

/** Follow a reference: walk `target` in its module, remembering where in the linted file we came from. */
function follow(walk: Walk, target: Target | null, from: ESTree.Node, visit: (node: ESTree.Node, walk: Walk) => void) {
  if (!target || walk.depth >= MAX_DEPTH || walk.seen.has(target.node)) return;
  walk.seen.add(target.node);
  visit(target.node, {
    ...walk,
    module: target.module ?? walk.module,
    via: walk.via ?? (walk.module ? null : from),
    depth: walk.depth + 1,
  });
}

/** Class strings returned by a function (arrow body or last `return`). */
function functionBody(node: ESTree.Node): ESTree.Node | null {
  if (node.type !== "ArrowFunctionExpression" && node.type !== "FunctionExpression" && node.type !== "FunctionDeclaration") return null;
  const body = node.body as ESTree.Node | null;
  if (!body) return null;
  if (body.type !== "BlockStatement") return body;
  for (let i = body.body.length - 1; i >= 0; i--) {
    const statement = body.body[i];
    if (statement?.type === "ReturnStatement") return (statement.argument as ESTree.Node | null) ?? null;
  }
  return null;
}

function walkNode(node: ESTree.Node | null | undefined, walk: Walk): void {
  if (!node) return;
  if (node.type === "SpreadElement") return walkNode(node.argument, walk);
  const expr = unwrap(node as ESTree.Expression);
  const text = walk.module ? walk.module.text : walk.context.sourceCode.text;
  switch (expr.type) {
    case "Literal":
      if (typeof expr.value === "string") walk.out.push(literalFor(text, expr as ESTree.StringLiteral, walk));
      break;
    case "TemplateLiteral":
      for (const quasi of expr.quasis) walk.out.push(literalFor(text, quasi, walk));
      for (const inner of expr.expressions) walkNode(inner, walk);
      break;
    case "ConditionalExpression":
      walkNode(expr.consequent, walk);
      walkNode(expr.alternate, walk);
      break;
    case "LogicalExpression":
      walkNode(expr.left, walk);
      walkNode(expr.right, walk);
      break;
    case "ArrayExpression":
      for (const element of expr.elements) walkNode(element, walk);
      break;
    case "ObjectExpression":
      for (const property of expr.properties) {
        if (property.type === "SpreadElement") {
          walkNode(property.argument, walk);
          continue;
        }
        if (property.key.type === "Literal" && typeof property.key.value === "string") {
          walk.out.push(literalFor(text, property.key as ESTree.StringLiteral, walk));
        }
        walkNode(property.value as ESTree.Node, walk);
      }
      break;
    case "CallExpression": {
      const name = calleeName(expr);
      if (name && walk.callees.includes(name)) {
        for (const arg of expr.arguments) walkNode(arg as ESTree.Node, walk);
        break;
      }
      // buttonVariants({ size }) where `const buttonVariants = cva(...)`, or a function returning classes.
      if (walk.resolve && expr.callee.type === "Identifier") {
        follow(walk, resolveName(walk, expr.callee as ESTree.IdentifierReference), expr, (target, inner) => {
          const body = functionBody(target);
          walkNode(body ?? target, inner);
        });
      }
      break;
    }
    case "Identifier":
      if (walk.resolve) {
        follow(walk, resolveName(walk, expr as ESTree.IdentifierReference), expr, (target, inner) => walkNode(target, inner));
      }
      break;
    case "MemberExpression": {
      // classes.root / sizes[size] where `const classes = { root: "..." }`
      if (!walk.resolve || expr.object.type !== "Identifier") break;
      const key =
        !expr.computed && expr.property.type === "Identifier"
          ? expr.property.name
          : expr.property.type === "Literal"
            ? String(expr.property.value)
            : null;
      follow(walk, resolveName(walk, expr.object as ESTree.IdentifierReference), expr, (node, inner) => {
        const target = unwrap(node as ESTree.Expression);
        if (target.type !== "ObjectExpression") return;
        for (const property of target.properties) {
          if (property.type !== "Property") continue;
          const name =
            property.key.type === "Identifier" ? property.key.name : property.key.type === "Literal" ? String(property.key.value) : null;
          if (key === null || name === key) walkNode(property.value as ESTree.Node, inner);
        }
      });
      break;
    }
    default:
      break;
  }
}

export interface CollectOptions {
  /** Follow variables, cva/tv definitions and object maps. Default `true`. */
  resolve?: boolean;
  /** Don't follow imports into other files. Default `false`. */
  sameFileOnly?: boolean;
}

/** Collect every string that statically ends up as a class in `node`. */
export function collectClassLiterals(
  context: Context,
  node: ESTree.Expression | ESTree.SpreadElement | null | undefined,
  callees: string[],
  options: CollectOptions = {},
): ClassLiteral[] {
  const walk: Walk = {
    context,
    callees,
    resolve: options.resolve ?? true,
    sameFileOnly: options.sameFileOnly ?? false,
    module: null,
    via: null,
    depth: 0,
    seen: new Set(),
    out: [],
  };
  walkNode(node, walk);
  return walk.out;
}

function attributeName(node: ESTree.JSXAttribute): string {
  return node.name.type === "JSXIdentifier" ? node.name.name : `${node.name.namespace.name}:${node.name.name.name}`;
}

/** Class strings of one JSX attribute, following references into variables, cva/tv and other files. */
export function classLiteralsOfAttribute(
  context: Context,
  node: ESTree.JSXAttribute,
  callees: string[],
  options: CollectOptions = {},
): ClassLiteral[] {
  const value = node.value;
  if (!value) return [];
  if (value.type === "Literal") return collectClassLiterals(context, value as ESTree.StringLiteral, callees, options);
  if (value.type === "JSXExpressionContainer" && value.expression.type !== "JSXEmptyExpression") {
    return collectClassLiterals(context, value.expression, callees, options);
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
  /** Emit a string once per reference to it (`open && enter`, `enter`), for rules that read where it's used. */
  perReference = false,
) {
  const attributes = options.attributes ?? DEFAULT_ATTRIBUTES;
  const callees = options.callees ?? DEFAULT_CALLEES;
  // Each string once, even when several attributes reference it. Other files are linted on their own.
  const seen = new Map<ESTree.Node, Set<ESTree.Node | null>>();
  const emit = (literal: ClassLiteral, owner: ESTree.JSXAttribute | ESTree.CallExpression) => {
    if (literal.foreign) return;
    const references = seen.get(literal.node);
    const reference = perReference ? (literal.via ?? null) : null;
    if (references && (!perReference || references.has(reference))) return;
    seen.set(literal.node, (references ?? new Set()).add(reference));
    onLiteral(literal, owner);
  };
  const collect = { sameFileOnly: true };
  return {
    JSXAttribute(node: ESTree.JSXAttribute) {
      if (!attributes.includes(attributeName(node))) return;
      for (const literal of classLiteralsOfAttribute(context, node, callees, collect)) emit(literal, node);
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
        for (const literal of collectClassLiterals(context, arg as ESTree.Expression, callees, collect)) emit(literal, node);
      }
    },
  };
}

/** Source location of one class inside a literal (falls back to the whole literal, or the reference to another file). */
export function classLoc(context: Context, literal: ClassLiteral, token: ClassToken) {
  if (literal.foreign) return (literal.via as ESTree.Node).loc;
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

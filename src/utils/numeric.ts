import type { Context, ESTree, Node, Scope, Variable } from "@oxlint/plugins";
import { findDeclaration, type ParsedModule, type ResolveSettings } from "./modules.ts";

/**
 * Source-level type inference for "is this expression a number?".
 *
 * Oxlint JS plugins can't query the TypeScript checker yet (oxc#19596), so this reads what the source says:
 * type annotations (also of imported interfaces and type aliases), initializers, `useState(0)`, arithmetic,
 * number formatting calls, `.length`, and `.map()` callbacks over typed arrays.
 * It answers "definitely a number" and errs on the side of `false`.
 */

const MAX_DEPTH = 10;

/** A type node plus the module it was written in (for resolving names inside it). */
interface TypeRef {
  node: ESTree.Node;
  module: ParsedModule;
}

// Loose access to TS-specific fields that the ESTree types don't expose on every node.
type Loose = any;

const ALWAYS_NUMERIC_BINARY = new Set(["-", "*", "/", "%", "**", "|", "&", "^", "<<", ">>", ">>>"]);
const NUMBER_FUNCTIONS = new Set(["Number", "parseInt", "parseFloat", "BigInt"]);
const NUMBER_TO_STRING = new Set(["toFixed", "toPrecision", "toExponential"]);
const SAME_AS_RECEIVER = new Set(["toLocaleString", "toString", "valueOf"]);
const NUMERIC_PROPERTIES = new Set(["length", "size", "byteLength"]);
const DATE_GETTER = /^get(UTC)?(FullYear|Month|Date|Day|Hours|Minutes|Seconds|Milliseconds|Time)$/;
const ARRAY_CALLBACKS = new Set(["map", "forEach", "filter", "find", "findLast", "some", "every", "flatMap"]);
const FC_TYPES = new Set(["FC", "FunctionComponent", "VFC", "VoidFunctionComponent"]);
const STATE_HOOKS = new Set(["useState"]);
const MEMO_HOOKS = new Set(["useMemo"]);
const WRAPPER_TYPES = new Set(["Readonly", "Partial", "Required", "NonNullable"]);

export interface NumericOptions {
  /** Extra functions that return formatted numbers (`formatCurrency`), by name or `obj.method`. */
  numericFunctions?: string[];
}

export class NumericInference {
  private readonly numericFunctions: Set<string>;
  private readonly context: Context;
  private readonly module: ParsedModule;
  private readonly settings: ResolveSettings;

  constructor(context: Context, module: ParsedModule, settings: ResolveSettings, options: NumericOptions = {}) {
    this.context = context;
    this.module = module;
    this.settings = settings;
    this.numericFunctions = new Set(options.numericFunctions ?? []);
  }

  /** Whether `node` definitely evaluates to a number (or a formatted number string). */
  isNumeric(node: ESTree.Node | null | undefined, depth = 0): boolean {
    if (!node || depth > MAX_DEPTH) return false;
    const next = depth + 1;
    switch (node.type) {
      case "Literal":
        return typeof node.value === "number" || typeof node.value === "bigint" || "bigint" in node;
      case "UnaryExpression":
        return node.operator === "-" || node.operator === "+" || node.operator === "~";
      case "UpdateExpression":
        return true;
      case "BinaryExpression":
        if (ALWAYS_NUMERIC_BINARY.has(node.operator)) return true;
        return node.operator === "+" && this.isNumeric(node.left, next) && this.isNumeric(node.right, next);
      case "ConditionalExpression":
        return this.isNumeric(node.consequent, next) && this.isNumeric(node.alternate, next);
      case "LogicalExpression":
        return node.operator !== "&&" && this.isNumeric(node.left, next) && this.isNumeric(node.right, next);
      case "ParenthesizedExpression":
      case "TSNonNullExpression":
      case "TSSatisfiesExpression":
        return this.isNumeric(node.expression, next);
      case "TSAsExpression":
        return this.isNumericType({ node: node.typeAnnotation, module: this.module }, next);
      case "Identifier":
        return this.isNumericIdentifier(node as ESTree.IdentifierReference, next);
      case "MemberExpression":
        return this.isNumericMember(node, next);
      case "CallExpression":
        return this.isNumericCall(node, next);
      default:
        return false;
    }
  }

  // ---------------------------------------------------------------------------------------------
  // Expressions

  private isNumericIdentifier(node: ESTree.IdentifierReference, depth: number): boolean {
    if (node.name === "Infinity" || node.name === "NaN") return true;
    const variable = this.findVariable(node);
    if (!variable) return false;
    const type = this.typeOfVariable(variable, depth);
    if (type) return this.isNumericType(type, depth);

    const def = variable.defs[0];
    if (!def) return false;
    if (def.type === "Variable") {
      const declarator = def.node as unknown as ESTree.VariableDeclarator;
      const init = declarator.init;
      if (!init) return false;
      // const total = a * b
      if (declarator.id.type === "Identifier") return this.isNumeric(init, depth);
      // const [count, setCount] = useState(0)
      if (declarator.id.type === "ArrayPattern" && declarator.id.elements[0] === (def.name as unknown)) {
        return this.isNumericState(init, depth);
      }
      return false;
    }
    if (def.type === "Parameter") {
      // ({ count = 0 }) / (count = 0)
      const parent = (def.name as Loose).parent as ESTree.Node | undefined;
      return parent?.type === "AssignmentPattern" && this.isNumeric(parent.right, depth);
    }
    return false;
  }

  private isNumericState(init: ESTree.Expression, depth: number): boolean {
    if (init.type !== "CallExpression" || !this.calleeIs(init, STATE_HOOKS)) return false;
    const typeArg = (init as Loose).typeArguments?.params?.[0] as ESTree.Node | undefined;
    if (typeArg) return this.isNumericType({ node: typeArg, module: this.module }, depth);
    const arg = init.arguments[0] as ESTree.Node | undefined;
    if (arg && (arg.type === "ArrowFunctionExpression" || arg.type === "FunctionExpression")) {
      return this.returnsNumeric(arg, depth);
    }
    return this.isNumeric(arg, depth);
  }

  private isNumericMember(node: ESTree.MemberExpression, depth: number): boolean {
    if (!node.computed && node.property.type === "Identifier") {
      if (NUMERIC_PROPERTIES.has(node.property.name)) return true;
      if (node.object.type === "Identifier" && (node.object.name === "Math" || node.object.name === "Number")) {
        return true;
      }
    }
    const type = this.typeOfExpression(node, depth);
    return type !== null && this.isNumericType(type, depth);
  }

  private isNumericCall(node: ESTree.CallExpression, depth: number): boolean {
    const callee = node.callee;
    const text = this.context.sourceCode.getText(callee as Node);
    if (this.numericFunctions.has(text)) return true;

    if (callee.type === "Identifier") {
      if (NUMBER_FUNCTIONS.has(callee.name) || this.numericFunctions.has(callee.name)) return true;
      if (MEMO_HOOKS.has(callee.name)) return this.returnsNumeric(node.arguments[0] as ESTree.Node | undefined, depth);
      return this.functionReturnsNumeric(callee, depth);
    }

    if (callee.type !== "MemberExpression" || callee.computed || callee.property.type !== "Identifier") return false;
    const method = callee.property.name;
    const object = callee.object;
    if (object.type === "Identifier" && (object.name === "Math" || object.name === "Number")) return true;
    if (object.type === "Identifier" && object.name === "Date" && method === "now") return true;
    if (object.type === "Identifier" && object.name === "React" && method === "useMemo") {
      return this.returnsNumeric(node.arguments[0] as ESTree.Node | undefined, depth);
    }
    if (this.numericFunctions.has(method)) return true;
    if (NUMBER_TO_STRING.has(method) || DATE_GETTER.test(method)) return true;
    if (SAME_AS_RECEIVER.has(method)) return this.isNumeric(object, depth);
    if (method === "format") return this.isNumberFormat(object, depth);
    return false;
  }

  /** `new Intl.NumberFormat(...)`, or a variable initialized with it. */
  private isNumberFormat(node: ESTree.Node, depth: number): boolean {
    if (depth > MAX_DEPTH) return false;
    if (node.type === "NewExpression" || node.type === "CallExpression") {
      const text = this.context.sourceCode.getText(node.callee as Node);
      return text === "Intl.NumberFormat" || text === "NumberFormat";
    }
    if (node.type === "Identifier") {
      const def = this.findVariable(node as ESTree.IdentifierReference)?.defs[0];
      if (def?.type !== "Variable") return false;
      const init = (def.node as unknown as ESTree.VariableDeclarator).init;
      if (!init) return false;
      if (init.type === "CallExpression" && this.calleeIs(init, MEMO_HOOKS)) {
        const fn = init.arguments[0] as Loose;
        return fn?.body ? this.isNumberFormat(fn.body.type === "BlockStatement" ? returnArgument(fn.body) : fn.body, depth + 1) : false;
      }
      return this.isNumberFormat(init, depth + 1);
    }
    return false;
  }

  /** Function-like node whose return type or expression body is numeric. */
  private returnsNumeric(fn: ESTree.Node | null | undefined, depth: number): boolean {
    if (!fn || (fn.type !== "ArrowFunctionExpression" && fn.type !== "FunctionExpression" && fn.type !== "FunctionDeclaration" && fn.type !== "TSDeclareFunction")) {
      return false;
    }
    const returnType = (fn as Loose).returnType?.typeAnnotation as ESTree.Node | undefined;
    if (returnType) return this.isNumericType({ node: returnType, module: this.module }, depth);
    const body = (fn as Loose).body as ESTree.Node | undefined;
    if (!body) return false;
    if (body.type !== "BlockStatement") return this.isNumeric(body, depth);
    const argument = returnArgument(body);
    return argument !== null && this.isNumeric(argument, depth);
  }

  /** `formatPrice(x)` where `formatPrice` is declared (here or imported) with a numeric return. */
  private functionReturnsNumeric(callee: ESTree.IdentifierReference, depth: number): boolean {
    const variable = this.findVariable(callee);
    const def = variable?.defs[0];
    if (def?.type === "FunctionName") return this.returnsNumeric(def.node as unknown as ESTree.Node, depth);
    if (def?.type === "Variable") {
      return this.returnsNumeric((def.node as unknown as ESTree.VariableDeclarator).init, depth);
    }
    if (def?.type === "ImportBinding") {
      const found = findDeclaration(this.module, callee.name, this.settings);
      if (!found) return false;
      const node = found.node.type === "VariableDeclarator" ? found.node.init : found.node;
      const returnType = (node as Loose)?.returnType?.typeAnnotation as ESTree.Node | undefined;
      return returnType ? this.isNumericType({ node: returnType, module: found.module }, depth) : false;
    }
    return false;
  }

  private calleeIs(call: ESTree.CallExpression, names: Set<string>): boolean {
    const callee = call.callee;
    if (callee.type === "Identifier") return names.has(callee.name);
    return callee.type === "MemberExpression" && callee.property.type === "Identifier" && names.has(callee.property.name);
  }

  // ---------------------------------------------------------------------------------------------
  // Declared types

  private findVariable(node: ESTree.IdentifierReference): Variable | null {
    let scope: Scope | null = this.context.sourceCode.getScope(node as unknown as Parameters<Context["sourceCode"]["getScope"]>[0]);
    while (scope) {
      const variable = scope.set.get(node.name);
      if (variable) return variable;
      scope = scope.upper;
    }
    return null;
  }

  /** Declared type of an expression: identifiers, member chains and `as` casts. */
  private typeOfExpression(node: ESTree.Node, depth: number): TypeRef | null {
    if (depth > MAX_DEPTH) return null;
    switch (node.type) {
      case "Identifier": {
        const variable = this.findVariable(node as ESTree.IdentifierReference);
        return variable ? this.typeOfVariable(variable, depth + 1) : null;
      }
      case "MemberExpression": {
        if (node.computed || node.property.type !== "Identifier") {
          // items[0] to element type
          const objectType = this.typeOfExpression(node.object, depth + 1);
          return objectType ? this.elementType(objectType, depth + 1) : null;
        }
        const objectType = this.typeOfExpression(node.object, depth + 1);
        return objectType ? this.memberType(objectType, node.property.name, depth + 1) : null;
      }
      case "TSAsExpression":
        return { node: node.typeAnnotation, module: this.module };
      case "TSNonNullExpression":
      case "ParenthesizedExpression":
        return this.typeOfExpression(node.expression, depth + 1);
      default:
        return null;
    }
  }

  /** Declared type of a variable: its annotation, destructured props, or `.map()` callback element. */
  private typeOfVariable(variable: Variable, depth: number): TypeRef | null {
    const def = variable.defs[0];
    if (!def || depth > MAX_DEPTH) return null;
    const name = def.name as unknown as ESTree.Node;
    const own = annotation(name);
    if (own) return { node: own, module: this.module };

    if (def.type === "Variable") {
      const declarator = def.node as unknown as ESTree.VariableDeclarator;
      const patternType = annotation(declarator.id);
      return patternType ? this.typeInPattern(declarator.id, name, { node: patternType, module: this.module }, depth) : null;
    }

    if (def.type === "Parameter") {
      const fn = def.node as unknown as ESTree.Function | ESTree.ArrowFunctionExpression;
      for (const [index, param] of fn.params.entries()) {
        if (!containsNode(param as ESTree.Node, name)) continue;
        const paramType = this.parameterType(fn, param as ESTree.Node, index, depth);
        if (!paramType) return null;
        return this.typeInPattern(param as ESTree.Node, name, paramType, depth);
      }
    }
    return null;
  }

  /** Type of one function parameter: its annotation, `FC<Props>`, or the element type of `.map()`. */
  private parameterType(fn: ESTree.Node, param: ESTree.Node, index: number, depth: number): TypeRef | null {
    const own = annotation(param.type === "AssignmentPattern" ? param.left : param);
    if (own) return { node: own, module: this.module };
    const parent = (fn as Loose).parent as ESTree.Node | undefined;

    // const Price: FC<Props> = ({ amount }) => ...
    if (index === 0 && parent?.type === "VariableDeclarator") {
      const fcType = annotation(parent.id) as Loose;
      const typeName = fcType?.typeName;
      const name = typeName?.type === "Identifier" ? typeName.name : typeName?.right?.name;
      const props = fcType?.typeArguments?.params?.[0];
      if (fcType?.type === "TSTypeReference" && FC_TYPES.has(name) && props) return { node: props, module: this.module };
    }

    // items.map((item) => ...)
    if (index === 0 && parent?.type === "CallExpression" && parent.arguments[0] === (fn as unknown)) {
      const callee = parent.callee;
      if (callee.type === "MemberExpression" && callee.property.type === "Identifier" && ARRAY_CALLBACKS.has(callee.property.name)) {
        const arrayType = this.typeOfExpression(callee.object, depth + 1);
        return arrayType ? this.elementType(arrayType, depth + 1) : null;
      }
    }
    return null;
  }

  /** Walk a destructuring pattern down to `target`, narrowing `type` by property keys. */
  private typeInPattern(pattern: ESTree.Node, target: ESTree.Node, type: TypeRef, depth: number): TypeRef | null {
    if (pattern === target) return type;
    switch (pattern.type) {
      case "AssignmentPattern":
        return this.typeInPattern(pattern.left, target, type, depth);
      case "ObjectPattern":
        for (const property of pattern.properties) {
          if (property.type !== "Property" || !containsNode(property.value, target)) continue;
          const key =
            property.key.type === "Identifier" ? property.key.name : property.key.type === "Literal" ? String(property.key.value) : null;
          const memberType = key ? this.memberType(type, key, depth + 1) : null;
          return memberType ? this.typeInPattern(property.value, target, memberType, depth + 1) : null;
        }
        return null;
      case "ArrayPattern": {
        const element = this.elementType(type, depth + 1);
        if (!element) return null;
        for (const item of pattern.elements) {
          if (item && containsNode(item, target)) return this.typeInPattern(item, target, element, depth + 1);
        }
        return null;
      }
      default:
        return null;
    }
  }

  /** Follow type references to their declaration (interface / type alias), here or in imported files. */
  private resolve(type: TypeRef, depth: number): TypeRef | null {
    if (depth > MAX_DEPTH) return null;
    const node = type.node as Loose;
    if (node.type === "TSParenthesizedType") return this.resolve({ node: node.typeAnnotation, module: type.module }, depth + 1);
    if (node.type !== "TSTypeReference" || node.typeName?.type !== "Identifier") return type;
    const name = node.typeName.name as string;
    if (WRAPPER_TYPES.has(name) && node.typeArguments?.params?.[0]) {
      return this.resolve({ node: node.typeArguments.params[0], module: type.module }, depth + 1);
    }
    const found = findDeclaration(type.module, name, this.settings);
    if (!found) return type;
    if (found.node.type === "TSTypeAliasDeclaration") {
      return this.resolve({ node: found.node.typeAnnotation, module: found.module }, depth + 1);
    }
    return { node: found.node, module: found.module };
  }

  /** Type of `type[key]`. */
  private memberType(type: TypeRef, key: string, depth: number): TypeRef | null {
    const resolved = this.resolve(type, depth);
    if (!resolved || depth > MAX_DEPTH) return null;
    const node = resolved.node as Loose;
    const fromMembers = (members: Loose[]): TypeRef | null => {
      for (const member of members) {
        if (member.type !== "TSPropertySignature") continue;
        const name = member.key?.type === "Identifier" ? member.key.name : member.key?.value;
        if (name === key && member.typeAnnotation) return { node: member.typeAnnotation.typeAnnotation, module: resolved.module };
      }
      return null;
    };
    switch (node.type) {
      case "TSTypeLiteral":
        return fromMembers(node.members);
      case "TSInterfaceDeclaration": {
        const own = fromMembers(node.body.body);
        if (own) return own;
        for (const heritage of node.extends ?? []) {
          if (heritage.expression?.type !== "Identifier") continue;
          const base: TypeRef = {
            node: { type: "TSTypeReference", typeName: heritage.expression } as Loose,
            module: resolved.module,
          };
          const inherited = this.memberType(base, key, depth + 1);
          if (inherited) return inherited;
        }
        return null;
      }
      case "TSIntersectionType":
      case "TSUnionType":
        for (const part of node.types) {
          const found = this.memberType({ node: part, module: resolved.module }, key, depth + 1);
          if (found) return found;
        }
        return null;
      default:
        return null;
    }
  }

  /** Element type of `T[]`, `Array<T>`, `ReadonlyArray<T>`. */
  private elementType(type: TypeRef, depth: number): TypeRef | null {
    const resolved = this.resolve(type, depth);
    if (!resolved) return null;
    const node = resolved.node as Loose;
    if (node.type === "TSArrayType") return { node: node.elementType, module: resolved.module };
    if (node.type === "TSTypeOperator") return this.elementType({ node: node.typeAnnotation, module: resolved.module }, depth + 1);
    if (
      node.type === "TSTypeReference" &&
      node.typeName?.type === "Identifier" &&
      (node.typeName.name === "Array" || node.typeName.name === "ReadonlyArray") &&
      node.typeArguments?.params?.[0]
    ) {
      return { node: node.typeArguments.params[0], module: resolved.module };
    }
    return null;
  }

  /** `number`, `bigint`, numeric literals, unions of those (with `null` / `undefined`), and aliases of them. */
  isNumericType(type: TypeRef, depth = 0): boolean {
    if (depth > MAX_DEPTH) return false;
    const node = type.node as Loose;
    switch (node.type) {
      case "TSNumberKeyword":
      case "TSBigIntKeyword":
        return true;
      case "TSLiteralType":
        return typeof node.literal?.value === "number" || node.literal?.type === "UnaryExpression";
      case "TSUnionType": {
        const parts = (node.types as Loose[]).filter((part) => part.type !== "TSNullKeyword" && part.type !== "TSUndefinedKeyword");
        return parts.length > 0 && parts.every((part) => this.isNumericType({ node: part, module: type.module }, depth + 1));
      }
      case "TSParenthesizedType":
        return this.isNumericType({ node: node.typeAnnotation, module: type.module }, depth + 1);
      case "TSTypeReference": {
        if (node.typeName?.type === "Identifier" && node.typeName.name === "Number") return true;
        const resolved = this.resolve(type, depth + 1);
        return resolved !== null && resolved.node !== type.node && this.isNumericType(resolved, depth + 1);
      }
      default:
        return false;
    }
  }
}

function annotation(node: ESTree.Node | null | undefined): ESTree.Node | null {
  return ((node as Loose)?.typeAnnotation?.typeAnnotation as ESTree.Node | undefined) ?? null;
}

function containsNode(outer: ESTree.Node, inner: ESTree.Node): boolean {
  return outer.start <= inner.start && inner.end <= outer.end;
}

/** Argument of the last top-level `return` in a block. */
function returnArgument(block: ESTree.BlockStatement): ESTree.Node | null {
  for (let i = block.body.length - 1; i >= 0; i--) {
    const statement = block.body[i];
    if (statement?.type === "ReturnStatement") return (statement.argument as ESTree.Node | null) ?? null;
  }
  return null;
}

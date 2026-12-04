import { globSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import type { Context, ESTree } from "@oxlint/plugins";
import postcss, { type AtRule, type ChildNode, type Container, type Declaration, type Root, type Rule } from "postcss";
import postcssScss from "postcss-scss";
import { type ClassToken, classLiteralsOfAttribute, currentModule, resolveSettings, splitClasses } from "./classes.ts";
import { packageRoot, resolveImport } from "./modules.ts";
import { toCamelCase } from "./styles.ts";

/**
 * Stylesheets behind class names: CSS modules (`styles.menu`), stylesheets imported for their side effects
 * (`import "./menu.css"`) and `settings.systomic.stylesheets`. Element rules use this to see declarations and
 * `@apply`'d utilities that don't appear in the JSX.
 */

export interface CssDeclaration {
  /** camelCase property, for example `transformOrigin`. */
  prop: string;
  value: string;
  /** Inside a pseudo-class, attribute selector, `@media`, `@starting-style` … (a state, not the base style). */
  conditional: boolean;
  selector: string;
  file: string;
  line: number;
  /** Class that matched, and whether it came from a CSS module (`styles.menu`) or a global stylesheet. */
  className?: string;
  fromModule?: boolean;
  /** The PostCSS node, for reporting from Stylelint. */
  node?: Declaration;
  /** Inside `@utility` or `@layer`: below unlayered CSS in the cascade, like Tailwind's own utilities. */
  layered?: boolean;
  /** Source position: the offset in its stylesheet, then (in `ElementCss`) also the stylesheet's rank, for cascade order. */
  order?: number;
}

export interface SheetRule {
  selector: string;
  conditional: boolean;
  /** Inside `@utility` or `@layer`. */
  layered: boolean;
  declarations: CssDeclaration[];
  /** Utilities from `@apply`. */
  applied: string[];
  /** Source offset of each `applied` utility's `@apply`, to order it against `declarations`. */
  appliedAt: number[];
  /** The `@apply` at-rules, for reporting from Stylelint. */
  applyNodes: AtRule[];
  line: number;
  /** The rule, or the `@utility` at-rule. */
  node: Rule | AtRule;
}

export interface Sheet {
  file: string;
  rules: SheetRule[];
  /** Class name (unescaped) to rules whose selector mentions it. */
  byClass: Map<string, SheetRule[]>;
  /** `@keyframes` name to declarations. */
  keyframes: Map<string, CssDeclaration[]>;
}

const CSS_MODULE = /\.module\.(css|scss)$/;
const STYLESHEET = /\.(css|scss)$/;
const sheetCache = new Map<string, { mtimeMs: number; sheet: Sheet | null }>();

/** Tailwind v4 `@utility touch-hitbox { … }` as the class it defines (`.touch-hitbox`); `null` for functional utilities (`tab-*`). */
export function utilitySelector(atRule: AtRule): string | null {
  const name = atRule.params.trim();
  return /^[\w-]+$/.test(name) ? `.${name}` : null;
}

export function resolveSelector(rule: Rule): string {
  const parent = rule.parent as ChildNode | undefined;
  const utility = parent?.type === "atrule" && (parent as AtRule).name === "utility" ? utilitySelector(parent as AtRule) : null;
  if (utility) return rule.selector.split(",").map((part) => (part.includes("&") ? part.replaceAll("&", utility) : `${utility} ${part.trim()}`)).join(",");
  if (parent?.type !== "rule") return rule.selector;
  const parentSelector = resolveSelector(parent as Rule);
  return rule.selector
    .split(",")
    .map((part) => (part.includes("&") ? part.replaceAll("&", parentSelector) : `${parentSelector} ${part.trim()}`))
    .join(",");
}

/** Inside `@utility` or `@layer`, or a rule nested in one. */
export function insideLayer(node: ChildNode | AtRule): boolean {
  let current: Container | undefined = node.type === "atrule" && node.name === "utility" ? (node as AtRule) : (node.parent as Container | undefined);
  while (current && current.type !== "root") {
    if (current.type === "atrule" && /^(utility|layer)$/.test((current as AtRule).name)) return true;
    current = current.parent as Container | undefined;
  }
  return false;
}

export function insideConditionalAtRule(node: ChildNode): boolean {
  let current = node.parent as Container | undefined;
  while (current && current.type !== "root") {
    if (current.type === "atrule" && /^(media|supports|container|starting-style)$/.test((current as AtRule).name)) return true;
    current = current.parent as Container | undefined;
  }
  return false;
}

/** A rule (or `@utility`) with its own declarations and `@apply`'d utilities. */
function sheetRule(node: Rule | AtRule, selector: string, file: string): SheetRule {
  const conditional = insideConditionalAtRule(node);
  const layered = insideLayer(node);
  const line = node.source?.start?.line ?? 0;
  const entry: SheetRule = { selector, conditional, layered, declarations: [], applied: [], appliedAt: [], applyNodes: [], line, node };
  for (const child of node.nodes ?? []) {
    const offset = child.source?.start?.offset ?? 0;
    if (child.type === "decl") {
      entry.declarations.push({
        prop: toCamelCase(child.prop),
        value: child.value,
        conditional,
        selector,
        file,
        line: child.source?.start?.line ?? line,
        node: child,
        layered,
        order: offset,
      });
    } else if (child.type === "atrule" && child.name === "apply") {
      const utilities = child.params.split(/\s+/).filter(Boolean);
      entry.applied.push(...utilities);
      entry.appliedAt.push(...utilities.map(() => offset));
      entry.applyNodes.push(child);
    }
  }
  return entry;
}

/** Index a parsed stylesheet: flattened rules (nesting and `@utility` resolved), keyframes and rules by class name. */
export function indexSheet(root: Root, file: string): Sheet {
  const rules: SheetRule[] = [];
  const keyframes = new Map<string, CssDeclaration[]>();
  root.walkRules((rule) => {
    if (rule.parent?.type === "atrule" && (rule.parent as AtRule).name.endsWith("keyframes")) return;
    rules.push(sheetRule(rule, resolveSelector(rule), file));
  });
  root.walkAtRules("utility", (atRule) => {
    const selector = utilitySelector(atRule);
    if (selector) rules.push(sheetRule(atRule, selector, file));
  });
  // Source order, as in the cascade: `@utility` blocks between the rules around them.
  rules.sort((a, b) => (a.node.source?.start?.offset ?? 0) - (b.node.source?.start?.offset ?? 0));
  root.walkAtRules(/keyframes$/, (atRule) => {
    const declarations: CssDeclaration[] = [];
    atRule.walkDecls((decl) => {
      declarations.push({
        prop: toCamelCase(decl.prop),
        value: decl.value,
        conditional: true,
        selector: `@keyframes ${atRule.params}`,
        file,
        line: decl.source?.start?.line ?? 0,
        node: decl,
      });
    });
    keyframes.set(atRule.params.trim(), declarations);
  });
  const byClass = new Map<string, SheetRule[]>();
  for (const rule of rules) {
    for (const match of rule.selector.matchAll(/\.((?:\\.|[\w-])+)/g)) {
      const name = (match[1] as string).replace(/\\(.)/g, "$1");
      const list = byClass.get(name) ?? [];
      if (!list.includes(rule)) list.push(rule);
      byClass.set(name, list);
    }
  }
  return { file, rules, byClass, keyframes };
}

function loadSheet(file: string): Sheet | null {
  let mtimeMs: number;
  try {
    mtimeMs = statSync(file).mtimeMs;
  } catch {
    return null;
  }
  const cached = sheetCache.get(file);
  if (cached?.mtimeMs === mtimeMs) return cached.sheet;

  let sheet: Sheet | null = null;
  try {
    const text = readFileSync(file, "utf8");
    const root = file.endsWith(".scss") ? postcssScss.parse(text, { from: file }) : postcss.parse(text, { from: file });
    sheet = indexSheet(root, file);
  } catch {
    sheet = null;
  }
  sheetCache.set(file, { mtimeMs, sheet });
  return sheet;
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Escape a class name the way it appears in a selector (`md:p-2` to `md\:p-2`). */
function cssEscape(name: string): string {
  return name.replace(/[^\w-]/g, (char) => `\\${char}`);
}

/**
 * What a selector styles for a class, for each part of a selector list: the element itself (`.knob` to `"base"`)
 * or its pseudo-element (`.knob::after` to `"after"`). Parts that style something else, like a state or a
 * descendant, are left out, so `.knob::after, .knob::before` to `["after", "before"]` and `.knob:hover` to `[]`.
 */
export function classTargets(selector: string, className: string): ("base" | "after" | "before")[] {
  const name = `.${cssEscape(className)}`;
  const targets = new Set<"base" | "after" | "before">();
  for (const part of selector.split(",")) {
    const trimmed = part.trim();
    if (trimmed === name) targets.add("base");
    else if (trimmed.startsWith(name)) {
      const pseudo = /^::?(after|before)$/.exec(trimmed.slice(name.length))?.[1];
      if (pseudo) targets.add(pseudo as "after" | "before");
    }
  }
  return [...targets];
}

/** What the stylesheets say about an element. */
export interface ElementCss {
  declarations: CssDeclaration[];
  /** `@apply`'d utilities, parsed like classes in JSX. */
  applied: ClassToken[];
  /**
   * Same, with the class they were applied in, the rule's selector, whether it sits in `@media` etc., and the
   * source position (`order`, comparable with `declarations`), so `@apply` and declarations replay in cascade order.
   */
  appliedFrom: { token: ClassToken; className: string; fromModule: boolean; selector: string; conditional: boolean; layered: boolean; order: number }[];
  selectors: string[];
  /** Declarations of `@keyframes` used by `animation` / `animation-name` on the element. */
  keyframes: CssDeclaration[];
  /** CSS module references by class name, for messages (`styles.menu`). */
  moduleClasses: { name: string; node: ESTree.Node }[];
}

/** Per-file lookup. Create once per linted file. */
export class CssLookup {
  /** Local import name to CSS module file. */
  private readonly modules = new Map<string, string>();
  /** Global stylesheets for this file. */
  private readonly globals: string[] = [];
  /** Stylesheet to cascade rank: `settings.systomic.stylesheets` (app-wide, loaded first), then imports in source order. */
  private readonly ranks = new Map<string, number>();
  private readonly context: Context;

  constructor(context: Context) {
    this.context = context;
    const module = currentModule(context);
    const settings = resolveSettings(context);
    const imported: string[] = [];
    for (const statement of module.program.body) {
      if (statement.type !== "ImportDeclaration") continue;
      const source = statement.source.value;
      if (!STYLESHEET.test(source)) continue;
      const file = resolveImport(context.filename, source, settings);
      if (!file) continue;
      imported.push(file);
      const local = statement.specifiers.find((specifier) => specifier.type !== "ImportSpecifier")?.local.name;
      if (CSS_MODULE.test(source) && local) this.modules.set(local, file);
      else this.globals.push(file);
    }
    const stylesheets = (settings as { stylesheets?: string[] }).stylesheets ?? [];
    if (stylesheets.length > 0) {
      const root = packageRoot(path.dirname(context.filename));
      for (const pattern of stylesheets) {
        for (const match of globSync(pattern, { cwd: root })) {
          // Read each stylesheet once, even when it's both imported and configured.
          const file = path.resolve(root, match);
          if (!this.globals.includes(file) && ![...this.modules.values()].includes(file)) this.globals.push(file);
        }
      }
    }
    for (const file of [...this.globals.filter((file) => !imported.includes(file)), ...imported]) {
      if (!this.ranks.has(file)) this.ranks.set(file, this.ranks.size);
    }
  }

  get isEmpty(): boolean {
    return this.modules.size === 0 && this.globals.length === 0;
  }

  /** CSS-module classes referenced in an expression: `styles.menu`, `styles["menu"]`, inside `cn()` etc. */
  private moduleRefs(node: ESTree.Node | null | undefined, out: { file: string; name: string; node: ESTree.Node }[] = []) {
    if (!node) return out;
    switch (node.type) {
      case "MemberExpression": {
        if (node.object.type !== "Identifier") break;
        const file = this.modules.get(node.object.name);
        if (!file) break;
        const name =
          !node.computed && node.property.type === "Identifier"
            ? node.property.name
            : node.property.type === "Literal"
              ? String(node.property.value)
              : null;
        if (name) out.push({ file, name, node });
        break;
      }
      case "CallExpression":
        for (const arg of node.arguments) this.moduleRefs(arg as ESTree.Node, out);
        break;
      case "ConditionalExpression":
        this.moduleRefs(node.consequent, out);
        this.moduleRefs(node.alternate, out);
        break;
      case "LogicalExpression":
        this.moduleRefs(node.left, out);
        this.moduleRefs(node.right, out);
        break;
      case "ArrayExpression":
        for (const element of node.elements) this.moduleRefs(element as ESTree.Node | null, out);
        break;
      case "TemplateLiteral":
        for (const expression of node.expressions) this.moduleRefs(expression, out);
        break;
      case "ParenthesizedExpression":
      case "TSAsExpression":
      case "TSNonNullExpression":
        this.moduleRefs(node.expression, out);
        break;
      default:
        break;
    }
    return out;
  }

  /** Stylesheet facts for an element, from its class attributes. */
  ofElement(opening: ESTree.JSXOpeningElement, classAttributes: string[], callees: string[]): ElementCss {
    const result: ElementCss = { declarations: [], applied: [], appliedFrom: [], selectors: [], keyframes: [], moduleClasses: [] };
    if (this.isEmpty) return result;
    const lookups: { file: string; name: string; fromModule: boolean }[] = [];

    for (const attribute of opening.attributes) {
      if (attribute.type !== "JSXAttribute" || attribute.name.type !== "JSXIdentifier") continue;
      if (!classAttributes.includes(attribute.name.name)) continue;
      if (attribute.value?.type === "JSXExpressionContainer") {
        for (const ref of this.moduleRefs(attribute.value.expression as ESTree.Node)) {
          lookups.push({ file: ref.file, name: ref.name, fromModule: true });
          result.moduleClasses.push({ name: ref.name, node: ref.node });
        }
      }
      if (this.globals.length > 0) {
        for (const literal of classLiteralsOfAttribute(this.context, attribute, callees)) {
          for (const token of splitClasses(literal.value)) {
            for (const file of this.globals) lookups.push({ file, name: token.raw, fromModule: false });
          }
        }
      }
    }

    const animationNames = new Set<string>();
    const sheets = new Set<Sheet>();
    /** Cascade order: the stylesheet's rank, then the source position within it. */
    const order = (file: string, offset: number) => (this.ranks.get(file) ?? this.ranks.size) * 2 ** 32 + offset;
    for (const { file, name, fromModule } of lookups) {
      const sheet = loadSheet(file);
      if (!sheet) continue;
      sheets.add(sheet);
      const pattern = new RegExp(`\\.${escapeRegExp(cssEscape(name))}(?![\\w-]|\\\\)`);
      for (const rule of sheet.byClass.get(name) ?? []) {
        const parts = rule.selector.split(",").filter((part) => pattern.test(part));
        if (parts.length === 0) continue;
        // A state: anything after the class (pseudo, attribute, other class) or an ancestor in the selector.
        const conditional = rule.conditional || parts.every((part) => part.trim() !== `.${cssEscape(name)}`);
        result.selectors.push(...parts.map((part) => part.trim()));
        for (const declaration of rule.declarations) {
          result.declarations.push({
            ...declaration,
            conditional: declaration.conditional || conditional,
            className: name,
            fromModule,
            order: order(sheet.file, declaration.order ?? 0),
          });
          if (declaration.prop === "animationName" || declaration.prop === "animation") {
            for (const word of declaration.value.split(/[\s,]+/)) animationNames.add(word);
          }
        }
        for (const [index, utility] of rule.applied.entries()) {
          const token = splitClasses(utility)[0] as ClassToken;
          result.applied.push(token);
          const position = order(sheet.file, rule.appliedAt[index] ?? 0);
          result.appliedFrom.push({ token, className: name, fromModule, selector: rule.selector, conditional: rule.conditional, layered: rule.layered, order: position });
        }
      }
    }
    for (const sheet of sheets) {
      for (const name of animationNames) result.keyframes.push(...(sheet.keyframes.get(name) ?? []));
    }
    return result;
  }
}

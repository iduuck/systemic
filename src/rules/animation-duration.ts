import { defineRule, type ESTree, type Fixer, type Node } from "@oxlint/plugins";
import { type ClassOptions, classLoc, classVisitor, formatClass, replaceClassFix, splitClasses } from "../utils/classes.ts";
import {
  ANIMATION_PROPERTY,
  CATEGORY_LABELS,
  DEFAULT_LIMITS,
  DURATION_PROPERTIES,
  type DurationCategory,
  ITERATION_COUNT_PROPERTY,
  LOOPING_CLASS,
  categoryOfName,
  categoryOfRole,
  durationsOf,
  formatMs,
  tailwindDuration,
} from "../utils/durations.ts";
import { fileMatches } from "../utils/files.ts";
import { DEFAULT_STYLE_ATTRIBUTES, type StyleOptions, StyleResolver, propertyKey, staticStyleValue, toCamelCase } from "../utils/styles.ts";

interface Options extends ClassOptions, StyleOptions {
  /** Max duration in ms per category, merged over the defaults. */
  limits?: Partial<Record<DurationCategory, number>>;
  /** Component, variable or class names → category, for names the defaults don't recognize. */
  components?: Record<string, DurationCategory>;
  /** Files where longer animations are fine (marketing pages, onboarding), globs relative to the package root. */
  ignore?: string[];
}

/** Motion props whose objects can hold a `transition`. */
const MOTION_PROPS = new Set(["transition", "animate", "initial", "exit", "whileHover", "whileTap", "whileFocus", "whileDrag", "whileInView", "variants"]);
const MOTION_DURATION_KEYS = new Set(["duration", "visualDuration"]);
const CATEGORIES = Object.keys(DEFAULT_LIMITS);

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

function stringAttribute(element: ESTree.JSXOpeningElement, name: string): string | null {
  for (const attribute of element.attributes) {
    if (attribute.type !== "JSXAttribute" || attribute.name.type !== "JSXIdentifier" || attribute.name.name !== name) continue;
    if (attribute.value?.type === "Literal" && typeof attribute.value.value === "string") return attribute.value.value;
  }
  return null;
}

export default defineRule({
  meta: {
    type: "suggestion",
    docs: {
      url: "https://github.com/iduuck/systomic/blob/main/docs/rules/animation-duration.md",
      description:
        "UI animations stay short: 300ms by default, less for press feedback, tooltips and dropdowns, up to 400ms for toasts and 500ms for modals and drawers.",
    },
    hasSuggestions: true,
    messages: {
      tooLong: "`{{ found }}` is {{ ms }}. {{ label }} stay at or under {{ limit }}ms: shorter animations feel more responsive.",
      shorten: "Use {{ replacement }}",
    },
    schema: [
      {
        type: "object",
        properties: {
          limits: { type: "object", properties: Object.fromEntries(CATEGORIES.map((c) => [c, { type: "number" }])), additionalProperties: false },
          components: { type: "object", additionalProperties: { enum: CATEGORIES } },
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
    const limits = { ...DEFAULT_LIMITS, ...options.limits };
    const configured = options.components ?? {};
    const styleAttributes = options.styleAttributes ?? DEFAULT_STYLE_ATTRIBUTES;
    const styles = new StyleResolver(context.sourceCode.ast as unknown as ESTree.Program);

    const named = (name: string | null | undefined): DurationCategory | null =>
      name ? (configured[name] ?? categoryOfName(name)) : null;

    function categoryOfElement(element: ESTree.JSXOpeningElement): DurationCategory | null {
      const role = stringAttribute(element, "role");
      return named(jsxName(element.name)) ?? (role ? categoryOfRole(role) : null);
    }

    /**
     * What is animating: the element's own name or role first, then press feedback,
     * then the enclosing elements, components, variables and style keys (`DialogContent`, `tooltipStyles`).
     */
    function categoryOf(node: ESTree.Node, press: boolean): DurationCategory {
      const ancestors = (context.sourceCode.getAncestors(node as Node) as unknown as ESTree.Node[]).toReversed();
      const own = ancestors.find((ancestor) => ancestor.type === "JSXElement") as ESTree.JSXElement | undefined;
      const ownCategory = own ? categoryOfElement(own.openingElement) : null;
      if (ownCategory) return ownCategory;
      if (press) return "press";
      for (const ancestor of ancestors) {
        let category: DurationCategory | null = null;
        if (ancestor.type === "JSXElement" && ancestor !== own) category = categoryOfElement(ancestor.openingElement);
        else if (ancestor.type === "VariableDeclarator" && ancestor.id.type === "Identifier") category = named(ancestor.id.name);
        else if ((ancestor.type === "FunctionDeclaration" || ancestor.type === "ClassDeclaration") && ancestor.id) category = named(ancestor.id.name);
        else if (ancestor.type === "Property") category = named(propertyKey(ancestor as ESTree.ObjectProperty));
        if (category) return category;
      }
      return "default";
    }

    function report(found: string, ms: number, category: DurationCategory, loc: { node: ESTree.Node } | { loc: ESTree.Node["loc"] }, fix?: { replacement: string; fix: (fixer: Fixer) => unknown }) {
      const limit = limits[category];
      if (ms <= limit) return;
      context.report({
        messageId: "tooLong",
        data: { found, ms: formatMs(ms), label: CATEGORY_LABELS[category], limit: String(limit) },
        ...loc,
        suggest: fix ? [{ messageId: "shorten", data: { replacement: fix.replacement }, fix: fix.fix as never }] : [],
      } as never);
    }

    const classes = classVisitor(context, options, (literal) => {
      const tokens = splitClasses(literal.value);
      if (tokens.some((token) => LOOPING_CLASS.test(token.utility))) return;
      const press = tokens.some((token) => token.variants.includes("active"));
      for (const token of tokens) {
        const ms = tailwindDuration(token.utility);
        if (ms === null) continue;
        const category = categoryOf(literal.via ?? literal.node, press);
        const replacement = formatClass({ ...token, utility: `duration-${limits[category]}` });
        const fix = replaceClassFix(literal, token, replacement);
        report(token.raw, ms, category, { loc: classLoc(context, literal, token) }, fix ? { replacement: `\`${replacement}\``, fix } : undefined);
      }
    });

    /** Style declarations: `transition: "transform 400ms"`, `animationDuration: "0.5s"`. */
    function checkStyleValue(property: string, value: ESTree.Node, press: boolean, iterationCount?: string) {
      const raw = staticStyleValue(value);
      if (raw === null || typeof raw !== "string") return;
      const durations = durationsOf(property, raw, iterationCount);
      if (durations.length === 0) return;
      const category = categoryOf(value, press);
      for (const duration of durations) {
        const replacement = raw.replace(duration.raw, `${limits[category]}ms`);
        const quote = context.sourceCode.getText(value as Node)[0];
        const fixable = value.type === "Literal" && durations.length === 1;
        report(`${property}: ${context.sourceCode.getText(value as Node)}`, duration.ms, category, { node: value }, fixable
          ? { replacement: `\`${replacement}\``, fix: (fixer: Fixer) => fixer.replaceText(value as Node, `${quote}${replacement}${quote}`) }
          : undefined);
      }
    }

    function checkLeaves(property: string, node: ESTree.Node, press: boolean, iterationCount?: string) {
      if (node.type === "ObjectExpression") {
        for (const child of node.properties) {
          if (child.type !== "Property") continue;
          checkLeaves(property, child.value, press || propertyKey(child) === ":active", iterationCount);
        }
        return;
      }
      checkStyleValue(property, node, press, iterationCount);
    }

    /** `const spring = { duration: 0.5 }` in this file, for `transition={spring}`. */
    function resolveObject(node: ESTree.Node): ESTree.ObjectExpression | null {
      if (node.type === "ObjectExpression") return node;
      if (node.type !== "Identifier") return null;
      let scope: ReturnType<typeof context.sourceCode.getScope> | null = context.sourceCode.getScope(node as never);
      while (scope) {
        const variable = scope.set.get(node.name);
        const definition = variable?.defs[0];
        if (definition) {
          const declarator = definition.node as unknown as ESTree.Node;
          if (declarator.type === "VariableDeclarator" && declarator.init?.type === "ObjectExpression") return declarator.init;
          return null;
        }
        scope = scope.upper;
      }
      return null;
    }

    /** Motion: `duration` / `visualDuration` (seconds) anywhere in a motion prop's objects, unless it repeats. */
    function checkMotion(object: ESTree.ObjectExpression, press: boolean, seen = new Set<ESTree.Node>()) {
      if (seen.has(object)) return;
      seen.add(object);
      const repeats = object.properties.some((property) => property.type === "Property" && propertyKey(property) === "repeat");
      for (const property of object.properties) {
        if (property.type !== "Property") continue;
        const key = propertyKey(property);
        const value = property.value as ESTree.Node;
        if (key && MOTION_DURATION_KEYS.has(key) && !repeats && value.type === "Literal" && typeof value.value === "number") {
          const category = categoryOf(value, press);
          const seconds = limits[category] / 1000;
          report(`${key}: ${value.value}`, value.value * 1000, category, { node: value }, {
            replacement: `\`${key}: ${seconds}\``,
            fix: (fixer: Fixer) => fixer.replaceText(value as Node, String(seconds)),
          });
          continue;
        }
        const nested = resolveObject(value);
        if (nested) checkMotion(nested, press || key === "whileTap", seen);
      }
    }

    /**
     * The `animationIterationCount` in effect next to an animation duration (`"infinite"` makes it a loop):
     * the last one, and only after the last `animation` shorthand, which resets it.
     */
    function iterationCountOf(node: ESTree.ObjectProperty): string | undefined {
      const parent = (node as ESTree.Node & { parent?: ESTree.Node }).parent;
      if (parent?.type !== "ObjectExpression") return undefined;
      let count: string | undefined;
      for (const sibling of parent.properties) {
        const key = propertyKey(sibling);
        if (sibling.type !== "Property" || !key) continue;
        const property = toCamelCase(key);
        if (property === "animation") count = undefined;
        else if (ITERATION_COUNT_PROPERTY.test(property)) count = staticStyleValue(sibling.value as ESTree.Node) ?? undefined;
      }
      return count;
    }

    return {
      ...classes,
      Property(node: ESTree.ObjectProperty) {
        const key = propertyKey(node);
        if (!key) return;
        const property = toCamelCase(key);
        if (!DURATION_PROPERTIES.test(property)) return;
        if (!styles.inStyleContext(context, node, styleAttributes)) return;
        const ancestors = context.sourceCode.getAncestors(node as Node) as unknown as ESTree.Node[];
        const press = ancestors.some((ancestor) => ancestor.type === "Property" && propertyKey(ancestor as ESTree.ObjectProperty) === ":active");
        checkLeaves(property, node.value, press, ANIMATION_PROPERTY.test(property) ? iterationCountOf(node) : undefined);
      },
      JSXAttribute(node: ESTree.JSXAttribute) {
        classes.JSXAttribute(node);
        if (node.name.type !== "JSXIdentifier" || !MOTION_PROPS.has(node.name.name)) return;
        if (node.value?.type !== "JSXExpressionContainer") return;
        const object = resolveObject(node.value.expression as ESTree.Node);
        if (object) checkMotion(object, node.name.name === "whileTap");
      },
    };
  },
});

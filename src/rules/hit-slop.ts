import { defineRule, type ESTree, type Fixer, type Node } from "@oxlint/plugins";
import { type ClassOptions, DEFAULT_ATTRIBUTES, DEFAULT_CALLEES, classLiteralsOfAttribute, splitClasses } from "../utils/classes.ts";
import { CssLookup, classTargets, insideConditionalAtRule } from "../utils/css.ts";
import { fileMatches } from "../utils/files.ts";
import {
  DEFAULT_MIN_SIZE,
  INTERACTIVE_ROLES,
  type PseudoName,
  type Target,
  applyClasses,
  applyDeclaration,
  emptyTarget,
  freePseudo,
  hitArea,
  isInteractiveName,
  slopStep,
} from "../utils/hit-slop.ts";
import { DEFAULT_STYLE_ATTRIBUTES, type StyleOptions, StyleResolver, propertyKey, staticStyleValue, toCamelCase } from "../utils/styles.ts";

interface Options extends ClassOptions, StyleOptions {
  /** Smallest hit area in px, both ways. Default `24` (WCAG 2.5.8). */
  minSize?: number;
  /** px per spacing step (`size-4`). Default `4`. */
  spacing?: number;
  /** Extra component names that are controls (`["Swatch"]`). */
  components?: string[];
  /** Custom utilities that grow the hit area, class → px added on each side (`{ "touch-hitbox": 8 }`). */
  hitAreaClasses?: Record<string, number>;
  /** Files to skip, globs relative to the package root. */
  ignore?: string[];
}

const INTERACTIVE_TAGS = new Set(["button", "a", "input", "select", "summary"]);
const HANDLERS = new Set(["onClick", "onPointerDown", "onMouseDown", "onTouchStart"]);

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

function attribute(element: ESTree.JSXOpeningElement, name: string): ESTree.JSXAttribute | null {
  for (const attr of element.attributes) {
    if (attr.type === "JSXAttribute" && attr.name.type === "JSXIdentifier" && attr.name.name === name) return attr;
  }
  return null;
}

function stringAttribute(element: ESTree.JSXOpeningElement, name: string): string | null {
  const value = attribute(element, name)?.value;
  return value?.type === "Literal" && typeof value.value === "string" ? value.value : null;
}

/** Static style value; numbers stay numbers (px in React). StyleX conditional values use their `default`. */
function styleValue(node: ESTree.Node): string | number | null {
  if (node.type === "ObjectExpression") {
    const fallback = node.properties.find((p) => propertyKey(p) === "default");
    return fallback?.type === "Property" ? styleValue(fallback.value as ESTree.Node) : null;
  }
  if (node.type === "Literal" && typeof node.value === "number") return node.value;
  if (node.type === "UnaryExpression" && node.operator === "-" && node.argument.type === "Literal" && typeof node.argument.value === "number") {
    return -node.argument.value;
  }
  return staticStyleValue(node);
}

export default defineRule({
  meta: {
    type: "suggestion",
    docs: {
      url: "https://github.com/iduuck/systomic/blob/main/docs/rules/hit-slop.md",
      description: "Small buttons, links and controls get a hit area of at least 24px through a pseudo-element, without changing how they look.",
    },
    hasSuggestions: true,
    messages: {
      missing:
        "`<{{ name }}>` is {{ size }}: too small to hit reliably. Extend its hit area to {{ min }}px with a pseudo-element, without changing how it looks: `{{ replacement }}`.",
      tooSmall: "`<{{ name }}>` is {{ size }} and its hit area only reaches {{ area }}, under {{ min }}px. Use `{{ replacement }}`.",
      notPositioned:
        "`<{{ name }}>` has a hit area pseudo-element, but isn't positioned itself: the pseudo-element is placed against another ancestor. Add `relative`.",
      add: "Add `{{ replacement }}`",
    },
    schema: [
      {
        type: "object",
        properties: {
          minSize: { type: "number" },
          spacing: { type: "number" },
          components: { type: "array", items: { type: "string" } },
          hitAreaClasses: { type: "object", additionalProperties: { type: "number" } },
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
    const minSize = options.minSize ?? DEFAULT_MIN_SIZE;
    const spacing = options.spacing ?? 4;
    const extra = new Set(options.components ?? []);
    const hitAreaClasses = options.hitAreaClasses ?? {};
    const attributes = options.attributes ?? DEFAULT_ATTRIBUTES;
    const callees = options.callees ?? DEFAULT_CALLEES;
    const styleAttributes = options.styleAttributes ?? DEFAULT_STYLE_ATTRIBUTES;
    const styles = new StyleResolver(context.sourceCode.ast as unknown as ESTree.Program);
    const css = new CssLookup(context);

    /**
     * Hit areas from stylesheets: `@utility touch-hitbox { &::after { … } }`, `.tap-target::after`. Sizes stay with Stylelint.
     * Returns two replays in cascade order: `layered` (`@utility`, `@layer`) goes before the element's own classes,
     * which Tailwind sorts after them, and `unlayered` CSS after, as it beats every layer.
     */
    function stylesheetSteps(target: Target, element: ESTree.JSXOpeningElement): { layered: () => void; unlayered: () => void } {
      const none = { layered: () => {}, unlayered: () => {} };
      if (css.isEmpty) return none;
      const sheet = css.ofElement(element, attributes, callees);
      // Declarations and `@apply` in source order, so a later one overrides an earlier one, as in the cascade.
      const steps: { order: number; layered: boolean; apply: () => void }[] = [];
      for (const declaration of sheet.declarations) {
        const { className } = declaration;
        if (!className || (declaration.node && insideConditionalAtRule(declaration.node))) continue;
        steps.push({
          order: declaration.order ?? 0,
          layered: declaration.layered ?? false,
          apply: () => {
            for (const where of classTargets(declaration.selector, className)) {
              if (where === "base") {
                if (declaration.prop === "position") applyDeclaration(target, "position", declaration.value);
              } else applyDeclaration(target, declaration.prop, declaration.value, where);
            }
          },
        });
      }
      for (const { token, className, selector, conditional, layered, order } of sheet.appliedFrom) {
        if (conditional) continue;
        steps.push({
          order,
          layered,
          apply: () => {
            for (const where of classTargets(selector, className)) {
              if (where === "base") {
                if (token.variants.length > 0 || !/^(size|w|h)-/.test(token.utility)) applyClasses(target, [token], spacing, hitAreaClasses);
              } else applyClasses(target, [{ ...token, variants: [where, ...token.variants] }], spacing);
            }
          },
        });
      }
      steps.sort((a, b) => a.order - b.order);
      const replay = (layered: boolean) => () => {
        for (const step of steps) if (step.layered === layered) step.apply();
      };
      return { layered: replay(true), unlayered: replay(false) };
    }

    function isInteractive(element: ESTree.JSXOpeningElement): boolean {
      const name = jsxName(element.name);
      if (stringAttribute(element, "aria-hidden") === "true") return false;
      if (name === "input" && stringAttribute(element, "type") === "hidden") return false;
      if (INTERACTIVE_TAGS.has(name) || extra.has(name)) return true;
      const role = stringAttribute(element, "role");
      if (role && INTERACTIVE_ROLES.has(role)) return true;
      if (element.attributes.some((attr) => attr.type === "JSXAttribute" && attr.name.type === "JSXIdentifier" && HANDLERS.has(attr.name.name))) return true;
      return /^[A-Z]/.test(name) && isInteractiveName(name);
    }

    return {
      JSXOpeningElement(element: ESTree.JSXOpeningElement) {
        if (!isInteractive(element)) return;
        const target: Target = emptyTarget();
        const classAttribute = attributes.map((name) => attribute(element, name)).find(Boolean) ?? null;
        const literals = classAttribute ? classLiteralsOfAttribute(context, classAttribute, callees, { sameFileOnly: true }) : [];
        const stylesheets = stylesheetSteps(target, element);
        stylesheets.layered();
        applyClasses(target, literals.flatMap((literal) => splitClasses(literal.value)), spacing, hitAreaClasses);
        stylesheets.unlayered();
        const objects = styles.objectsOfElement(element, styleAttributes);
        let stylex = false;
        for (const object of objects) {
          for (const property of object.properties) {
            const key = propertyKey(property);
            if (!key || property.type !== "Property") continue;
            const pseudo = /^::?(after|before)$/.exec(key)?.[1] as PseudoName | undefined;
            if (pseudo && property.value.type === "ObjectExpression") {
              stylex = true;
              for (const inner of property.value.properties) {
                const innerKey = propertyKey(inner);
                const value = inner.type === "Property" ? styleValue(inner.value as ESTree.Node) : null;
                if (innerKey && value !== null) applyDeclaration(target, toCamelCase(innerKey), value, pseudo);
              }
              continue;
            }
            if (/^[:@]/.test(key)) continue;
            const value = styleValue(property.value as ESTree.Node);
            if (value !== null) applyDeclaration(target, toCamelCase(key), value);
          }
        }
        stylex ||= objects.length > 0 && styles.usesStylex;

        const area = hitArea(target, minSize);
        if (!area) return;
        const name = jsxName(element.name);
        const step = slopStep(target, minSize, spacing);
        const enough = area.pseudo !== null && area.width >= minSize && area.height >= minSize;
        if (enough) {
          if (target.positioned || literals.length === 0) return;
          const value = classAttribute?.value;
          const fix = value?.type === "Literal" && typeof value.value === "string" ? (fixer: Fixer) => fixer.insertTextBeforeRange([value.end - 1, value.end - 1], " relative") : undefined;
          context.report({
            messageId: "notPositioned",
            node: element.name,
            data: { name },
            suggest: fix ? [{ messageId: "add", data: { replacement: "relative" }, fix }] : [],
          } as never);
          return;
        }

        const pseudo = area.pseudo ?? freePseudo(target);
        const replacement = stylex
          ? `"::${pseudo ?? "after"}": { content: "''", position: "absolute", inset: ${-Number(step) * spacing} }`
          : [target.positioned ? null : "relative", `${pseudo ?? "after"}:absolute`, `${pseudo ?? "after"}:-inset-${step}`]
              .filter((part) => part !== null && !(area.pseudo && part === `${area.pseudo}:absolute`))
              .join(" ");
        if (area.pseudo) {
          context.report({
            messageId: "tooSmall",
            node: element.name,
            data: { name, size: area.size, area: `${area.width}×${area.height}px`, min: String(minSize), replacement },
          });
          return;
        }
        const value = classAttribute?.value;
        const fixable = !stylex && pseudo !== null && value?.type === "Literal" && typeof value.value === "string";
        context.report({
          messageId: "missing",
          node: element.name,
          data: { name, size: area.size, min: String(minSize), replacement },
          suggest: fixable
            ? [{ messageId: "add", data: { replacement }, fix: (fixer: Fixer) => fixer.insertTextBeforeRange([(value as Node).end - 1, (value as Node).end - 1], ` ${replacement}`) }]
            : [],
        } as never);
      },
    };
  },
});

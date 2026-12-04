import { defineRule, type ESTree, type Node } from "@oxlint/plugins";
import {
  type ClassLiteral,
  type ClassOptions,
  type ClassToken,
  DEFAULT_CALLEES,
  classLiteralsOfAttribute,
  classLoc,
  classVisitor,
  collectClassLiterals,
  splitClasses,
} from "../utils/classes.ts";
import { fileMatches } from "../utils/files.ts";
import { type AnimationDeclaration, animationCascade } from "../utils/durations.ts";
import { cascadeRunsOnce, isKeyframeClass, isLoopModifier, isStateCondition, namesKeyframes, stateInSelector, stateVariant } from "../utils/keyframes.ts";
import { DEFAULT_STYLE_ATTRIBUTES, type StyleOptions, StyleResolver, propertyKey, staticStyleValue, toCamelCase } from "../utils/styles.ts";

interface Options extends ClassOptions, StyleOptions {
  /** Files to skip, globs relative to the package root. */
  ignore?: string[];
}

const ANIMATION_PROPERTIES = new Set(["animation", "animationName"]);
/** Where the search for a condition around a class string or style value ends. */
const BOUNDARIES = new Set([
  "JSXAttribute",
  "JSXElement",
  "VariableDeclarator",
  "Program",
  "FunctionDeclaration",
  "FunctionExpression",
  "ArrowFunctionExpression",
]);
/** Longest condition / value quoted in a message. */
const MAX_CONDITION = 40;
const MAX_VALUE = 80;

export default defineRule({
  meta: {
    type: "suggestion",
    docs: {
      url: "https://github.com/iduuck/systomic/blob/main/docs/rules/prefer-transition.md",
      description:
        "Suggest transitions over keyframe animations for state changes people can interrupt (drawers, sheets, accordions, menus): keyframes start from their first frame, so interrupting one makes the element jump. Covers Tailwind, inline styles and StyleX.",
    },
    messages: {
      preferTransition:
        "`{{ found }}` runs keyframes when {{ trigger }} changes. Keyframes always start from their first frame, so changing it mid-animation (closing a drawer while it opens) makes the element jump. Consider a transition: it starts from where the element is.",
    },
    schema: [
      {
        type: "object",
        properties: {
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
    const styleAttributes = options.styleAttributes ?? DEFAULT_STYLE_ATTRIBUTES;
    const styles = new StyleResolver(context.sourceCode.ast as unknown as ESTree.Program);

    const text = (node: ESTree.Node, max = MAX_CONDITION) => {
      const source = context.sourceCode.getText(node as Node).replace(/\s+/g, " ");
      return source.length > max ? `${source.slice(0, max - 1)}…` : source;
    };

    /**
     * The condition a node is picked by, up to the attribute or variable it belongs to:
     * `open ? "a" : "b"`, `open && "a"`, `cn({ "a": open })`.
     */
    function conditionOf(node: ESTree.Node): string | null {
      const ancestors = (context.sourceCode.getAncestors(node as Node) as unknown as ESTree.Node[]).toReversed();
      let child = node;
      for (const ancestor of ancestors) {
        let test: ESTree.Node | null = null;
        if (ancestor.type === "ConditionalExpression" && child !== ancestor.test) test = ancestor.test;
        // `??` only supplies a fallback, it isn't a condition.
        else if (ancestor.type === "LogicalExpression" && ancestor.operator !== "??" && child === ancestor.right) test = ancestor.left;
        else if (ancestor.type === "Property" && child === ancestor.key && ancestor.value) test = ancestor.value as ESTree.Node;
        if (test) {
          const condition = stateCondition(test);
          if (condition) return condition;
        }
        if (BOUNDARIES.has(ancestor.type)) break;
        child = ancestor;
      }
      return null;
    }

    /** A condition about an open / closed state (`open`, `isExpanded`), quoted for the message; not `reducedMotion` or `isMobile`. */
    function stateCondition(test: ESTree.Node): string | null {
      return isStateCondition(context.sourceCode.getText(test as Node)) ? `\`${text(test)}\`` : null;
    }

    const callees = options.callees ?? DEFAULT_CALLEES;
    /** Where a class string sits in the attribute: the reference to it (`open && enter`), or the string itself. */
    const position = (literal: ClassLiteral): ESTree.Node => literal.via ?? literal.node;

    /** Loop modifiers (`repeat-infinite`) anywhere in the attribute or class helper call, per owner, with where they sit. */
    const loopModifiers = new Map<ESTree.Node, { token: ClassToken; at: ESTree.Node }[]>();
    function loopModifiersOf(owner: ESTree.JSXAttribute | ESTree.CallExpression) {
      let found = loopModifiers.get(owner);
      if (!found) {
        const literals =
          owner.type === "JSXAttribute"
            ? classLiteralsOfAttribute(context, owner, callees, { sameFileOnly: true })
            : owner.arguments.flatMap((arg) => collectClassLiterals(context, arg as ESTree.Expression, callees, { sameFileOnly: true }));
        found = literals.flatMap((literal) =>
          splitClasses(literal.value)
            .filter((token) => isLoopModifier(token.utility))
            .map((token) => ({ token, at: position(literal) })),
        );
        loopModifiers.set(owner, found);
      }
      return found;
    }

    const contains = (outer: ESTree.Node, inner: ESTree.Node) => outer.start <= inner.start && inner.end <= outer.end;

    /** Whether two places sit in different branches of one conditional (`open ? a : b`), so they never apply together. */
    function exclusive(a: ESTree.Node, b: ESTree.Node): boolean {
      for (const ancestor of context.sourceCode.getAncestors(a as Node) as unknown as ESTree.Node[]) {
        if (ancestor.type !== "ConditionalExpression" || !contains(ancestor, b)) continue;
        const aInConsequent = contains(ancestor.consequent, a);
        const bInConsequent = contains(ancestor.consequent, b);
        const aInAlternate = contains(ancestor.alternate, a);
        const bInAlternate = contains(ancestor.alternate, b);
        if ((aInConsequent && bInAlternate) || (aInAlternate && bInConsequent)) return true;
      }
      return false;
    }

    /**
     * A loop modifier that applies together with the animation: without variants or with the same ones
     * (`hover:animate-infinite` only loops on hover), and not in the other branch of a conditional.
     */
    const loops = (token: ClassToken, at: ESTree.Node, modifiers: { token: ClassToken; at: ESTree.Node }[]) =>
      modifiers.some(
        (modifier) =>
          (modifier.token.variants.length === 0 || modifier.token.variants.join(":") === token.variants.join(":")) &&
          !exclusive(at, modifier.at),
      );

    // A string used in several places (`const enter = "animate-in"`) is checked at each use: `open && enter` is a state change.
    const reported = new Set<string>();
    const classes = classVisitor(
      context,
      options,
      (literal: ClassLiteral, owner) => {
        const at = position(literal);
        let condition: { text: string; at: ESTree.Node } | null | undefined;
        for (const token of splitClasses(literal.value)) {
          if (!isKeyframeClass(token.utility)) continue;
          if (loops(token, at, loopModifiersOf(owner))) continue;
          const variant = stateVariant(token.variants);
          if (!variant && condition === undefined) {
            const own = conditionOf(literal.node);
            const atReference = !own && literal.via ? conditionOf(literal.via) : null;
            condition = own ? { text: own, at: literal.node } : atReference ? { text: atReference, at: literal.via as ESTree.Node } : null;
          }
          const trigger = variant ? `\`${variant}\`` : condition?.text;
          if (!trigger) continue;
          // Report on the reference when the condition is there, else on the class in the string.
          const loc = !variant && condition?.at === literal.via ? (literal.via as ESTree.Node).loc : classLoc(context, literal, token);
          const key = `${loc.start.line}:${loc.start.column}:${token.raw}`;
          if (reported.has(key)) continue;
          reported.add(key);
          context.report({ messageId: "preferTransition", data: { found: token.raw, trigger }, loc });
        }
      },
      true,
    );

    /**
     * Whether `leaf`, as the value of `property`, runs keyframes once: not `none` / `undefined`, and not looping
     * once the object's `animationIterationCount` and shorthands are applied in order. Non-static values (StyleX keyframes) count.
     */
    function runsOnce(property: ESTree.ObjectProperty, leaf: ESTree.Node, condition?: string): boolean {
      if (leaf.type === "Identifier" && leaf.name === "undefined") return false;
      if (leaf.type === "Literal" && (leaf.value === null || typeof leaf.value === "boolean")) return false;
      const value = staticStyleValue(leaf);
      const name = toCamelCase(propertyKey(property) ?? "");
      if (value !== null && !namesKeyframes(value, name === "animation")) return false;
      const object = property.parent as ESTree.Node | undefined;
      if (object?.type !== "ObjectExpression") return true;
      const declarations: AnimationDeclaration[] = [];
      for (const sibling of object.properties) {
        const key = sibling.type === "Property" ? propertyKey(sibling) : null;
        if (!key || sibling.type !== "Property") continue;
        declarations.push({ property: toCamelCase(key), value: sibling === property ? value : staticValues(sibling.value as ESTree.Node, condition) });
      }
      return cascadeRunsOnce(animationCascade(declarations));
    }

    /**
     * A static value, or the static branches of a StyleX conditional value; `null` when unknown. Under a condition
     * (`":where([data-open])"`), only the value for that condition counts (or `default` when it has none).
     */
    function staticValues(node: ESTree.Node, condition?: string): string | string[] | null {
      if (node.type !== "ObjectExpression") return staticStyleValue(node);
      const entries = node.properties.filter((entry): entry is ESTree.ObjectProperty => entry.type === "Property");
      if (condition !== undefined) {
        const match = entries.find((entry) => propertyKey(entry) === condition) ?? entries.find((entry) => propertyKey(entry) === "default");
        if (match) return staticStyleValue(match.value as ESTree.Node);
      }
      const values: string[] = [];
      for (const entry of entries) {
        const value = staticStyleValue(entry.value as ESTree.Node);
        if (value === null) return null;
        values.push(value);
      }
      return values;
    }

    /** Leaves of a conditional value: `open ? "in 300ms" : "out 300ms"`, `open && "in 300ms"`. */
    function branches(node: ESTree.Node): ESTree.Node[] {
      if (node.type === "ConditionalExpression") return [...branches(node.consequent), ...branches(node.alternate)];
      if (node.type === "LogicalExpression") return branches(node.right);
      if (node.type === "ParenthesizedExpression") return branches(node.expression);
      return [node];
    }

    /** A later `animation` / `animationName` in the same object sets the names instead (and is checked on its own). */
    function overridden(property: ESTree.ObjectProperty): boolean {
      const object = property.parent as ESTree.Node | undefined;
      if (object?.type !== "ObjectExpression") return false;
      return object.properties.slice(object.properties.indexOf(property) + 1).some((sibling) => {
        const key = sibling.type === "Property" ? propertyKey(sibling) : null;
        return key !== null && ANIMATION_PROPERTIES.has(toCamelCase(key));
      });
    }

    /** The first state test in a chain of conditionals: `reducedMotion ? "none" : open ? "in" : "out"` gives `open`. */
    function stateTestOf(node: ESTree.Node): string | null {
      if (node.type === "ParenthesizedExpression") return stateTestOf(node.expression);
      if (node.type === "ConditionalExpression") {
        return stateCondition(node.test) ?? stateTestOf(node.consequent) ?? stateTestOf(node.alternate);
      }
      if (node.type === "LogicalExpression") return (node.operator === "??" ? null : stateCondition(node.left)) ?? stateTestOf(node.right);
      return null;
    }

    /** A StyleX condition (`":where([data-state=open])"`) around the declaration. */
    function stateKeyAround(node: ESTree.Node): string | null {
      const ancestors = context.sourceCode.getAncestors(node as Node) as unknown as ESTree.Node[];
      for (const ancestor of ancestors.toReversed()) {
        if (ancestor.type !== "Property") continue;
        const state = stateInSelector(propertyKey(ancestor as ESTree.ObjectProperty) ?? "");
        if (state) return `\`${state}\``;
      }
      return null;
    }

    function checkAnimation(property: ESTree.ObjectProperty, name: string) {
      const value = property.value as ESTree.Node;
      const found = (node: ESTree.Node) => `${name}: ${text(node, MAX_VALUE)}`;

      // StyleX conditional value: `{ default: "none", ":where([data-state=open])": slideIn }`.
      // Under a state key itself, every entry that runs once plays on that state change.
      if (value.type === "ObjectExpression") {
        const around = stateKeyAround(property);
        for (const entry of value.properties) {
          if (entry.type !== "Property") continue;
          const key = propertyKey(entry) ?? "";
          const state = stateInSelector(key);
          const leaf = entry.value as ESTree.Node;
          const trigger = state ? `\`${state}\`` : around;
          if (!trigger || !runsOnce(property, leaf, key)) continue;
          context.report({ messageId: "preferTransition", data: { found: found(leaf), trigger }, node: leaf });
        }
        return;
      }

      if (value.type === "ConditionalExpression" || value.type === "LogicalExpression") {
        if (!branches(value).some((leaf) => runsOnce(property, leaf))) return;
        const trigger = stateTestOf(value) ?? conditionOf(property);
        if (trigger) context.report({ messageId: "preferTransition", data: { found: found(value), trigger }, node: value });
        return;
      }

      if (!runsOnce(property, value)) return;
      // `style={open ? { animation: "in" } : { animation: "out" }}`, or a StyleX state key around it.
      const trigger = stateKeyAround(property) ?? conditionOf(property);
      if (trigger) context.report({ messageId: "preferTransition", data: { found: found(value), trigger }, node: value });
    }

    return {
      ...classes,
      Property(node: ESTree.ObjectProperty) {
        const key = propertyKey(node);
        if (!key) return;
        const name = toCamelCase(key);
        if (!ANIMATION_PROPERTIES.has(name)) return;
        if (!styles.inStyleContext(context, node, styleAttributes)) return;
        if (overridden(node)) return;
        checkAnimation(node, name);
      },
    };
  },
});

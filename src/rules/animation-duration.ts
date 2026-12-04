import { defineRule, type ESTree, type Fixer, type Node } from "@oxlint/plugins";
import { type ClassOptions, classLoc, classVisitor, formatClass, replaceClassFix, splitClasses } from "../utils/classes.ts";
import {
  CATEGORY_LABELS,
  DEFAULT_LIMITS,
  DURATION_PROPERTIES,
  type DurationCategory,
  LOOPING_CLASS,
  categoryOfName,
  categoryOfRole,
  durationsOf,
  formatMs,
  kebabName,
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

/** React Aria Components: `<TooltipTrigger>` / `<DialogTrigger>` wrap the overlay too, and a bare `<Tooltip>` is the overlay. */
const WRAPPING_TRIGGER_PACKAGES = new Set(["react-aria-components"]);
/** Props through which a root renders the overlay itself (`<Tooltip content={…}>`, MUI's `title`). */
const OVERLAY_PROPS = new Set(["content", "title", "label", "overlay", "popup"]);
/** A bare overlay name (`Menu`, `DropdownMenu`, `Popover`), not a part (`MenuItems`, `PopoverContent`): around a trigger, it's the root. */
const BARE_OVERLAY = /(^|-)(tooltip|hover-?card|preview-card|dialog|modal|drawer|sheet|dropdown|menu|menubar|select|combobox|popover|listbox|autocomplete|command)$/;

/**
 * Overlay parts outside the overlay itself: a trigger (`TooltipTrigger`, `Menu.Trigger`, Headless UI's `MenuButton`,
 * not a submenu's `SubTrigger`) or a root around it (`Tooltip.Root`, `Popover.Provider`, a bare `Tooltip` / `HoverCard`).
 * Toasts have no trigger and `Toast.Root` is the toast.
 */
function overlayPart(name: string, category: DurationCategory | null): "trigger" | "root" | null {
  if (!category || category === "toast") return null;
  const kebab = kebabName(name);
  if (/(^|-)trigger(-(styles?|variants|class(es|-name)?))?$/.test(kebab) && !/(^|-)sub(menu)?-trigger(-|$)/.test(kebab)) return "trigger";
  if (/^(menu|popover|listbox|combobox)-button$/.test(kebab)) return "trigger";
  if (/(^|-)(root|provider)$/.test(kebab) || (category === "tooltip" && /^(tooltip|hover-?card|preview-card)$/.test(kebab))) return "root";
  return null;
}

/** Overlays a `trigger` style slot opens: selects, menus, tooltips. An accordion's or a dialog's trigger slot is ordinary UI inside it. */
function slotOverlay(category: DurationCategory | null): boolean {
  return category === "dropdown" || category === "tooltip";
}

/** `trigger: …` in a style object or slot map. */
function isTriggerSlot(node: ESTree.Node): boolean {
  if (node.type !== "Property") return false;
  const key = propertyKey(node as ESTree.ObjectProperty);
  return key !== null && kebabName(key) === "trigger";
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
    const program = context.sourceCode.ast as unknown as ESTree.Program;
    const styles = new StyleResolver(program);
    /** Local names imported from packages whose triggers wrap the overlay: no trigger/root split for those. */
    const wrapping = new Set<string>();
    for (const statement of program.body) {
      if (statement.type !== "ImportDeclaration" || !WRAPPING_TRIGGER_PACKAGES.has(statement.source.value)) continue;
      for (const specifier of statement.specifiers) wrapping.add(specifier.local.name);
    }
    /** Names from `components` and React Aria imports keep their category: no trigger/root split. */
    const partOf = (name: string, category: DurationCategory | null) =>
      configured[name] || configured[name.split(".")[0] as string] || wrapping.has(name.split(".")[0] as string) ? null : overlayPart(name, category);

    const named = (name: string | null | undefined): DurationCategory | null =>
      name ? (configured[name] ?? categoryOfName(name)) : null;

    function categoryOfElement(element: ESTree.JSXOpeningElement): DurationCategory | null {
      const role = stringAttribute(element, "role");
      return named(jsxName(element.name)) ?? (role ? categoryOfRole(role) : null);
    }

    /**
     * What is animating: the element's own name or role first, then press feedback,
     * then the enclosing elements, components, variables and style keys (`DialogContent`, `tooltipStyles`).
     * Triggers, and the roots around them, are skipped: inside them (children, `render`) their own overlay's limit doesn't apply, an enclosing one's does.
     */
    function categoryOf(node: ESTree.Node, press: boolean): DurationCategory {
      const ancestors = (context.sourceCode.getAncestors(node as Node) as unknown as ESTree.Node[]).toReversed();
      const ownIndex = ancestors.findIndex((ancestor) => ancestor.type === "JSXElement");
      const own = ancestors[ownIndex] as ESTree.JSXElement | undefined;
      // A `trigger` slot on the element itself (`<Select classNames={{ trigger }} />`) is the button, not the overlay.
      const inSlot = ancestors.slice(0, ownIndex === -1 ? undefined : ownIndex).some(isTriggerSlot);
      const ownCategory = own && !inSlot ? categoryOfElement(own.openingElement) : null;
      // A part inside a trigger (`<Select.Trigger><Select.Icon /></Select.Trigger>`) is part of the button.
      const enclosing = ancestors.slice(ownIndex + 1).find((ancestor): ancestor is ESTree.JSXElement =>
        ancestor.type === "JSXElement" && categoryOfElement(ancestor.openingElement) !== null);
      const inTrigger = !!enclosing && partOf(jsxName(enclosing.openingElement.name), categoryOfElement(enclosing.openingElement)) === "trigger";
      // A root's own classes are its own (Ariakit's bare `<Tooltip>` is the popup); only a trigger's are ordinary UI.
      if (ownCategory && !inTrigger && partOf(jsxName(own!.openingElement.name), ownCategory) !== "trigger") return ownCategory;
      if (press) return "press";
      let attribute: string | null = null;
      /** The trigger just passed (its category, or "slot" for a `trigger` style key): the nearest bare overlay of that kind around it is its root. */
      let trigger: DurationCategory | "slot" | null = null;
      /** The overlay whose root was skipped: components and style variables named after it (`UserMenu`, `const select = tv(…)`) wrap that root. */
      let skipped: DurationCategory | null = null;
      for (const ancestor of inTrigger && ownCategory ? ancestors.slice(ownIndex + 1) : ancestors) {
        let name: string | null = null;
        let category: DurationCategory | null = null;
        if (ancestor.type === "JSXAttribute") attribute = ancestor.name.type === "JSXIdentifier" ? ancestor.name.name : null;
        else if (ancestor.type === "JSXElement") {
          // Reached through its children or `render`, a root wraps its trigger; through `content` / `title`, the overlay.
          const via = attribute;
          attribute = null;
          name = jsxName(ancestor.openingElement.name);
          category = categoryOfElement(ancestor.openingElement);
          const part = partOf(name, category);
          // Only the nearest bare overlay around a trigger is its root; one further out is the overlay itself.
          const ofTrigger = trigger === "slot" ? slotOverlay(category) : category === trigger;
          // A dialog root has no hover trigger around its content: only around a trigger is it skipped.
          const wrapsTrigger = (part === "root" && (trigger !== null || category !== "modal")) || (trigger !== null && part === null && category !== null && ofTrigger && BARE_OVERLAY.test(kebabName(name)));
          if (category !== null) trigger = null;
          if (wrapsTrigger && (via === null || !OVERLAY_PROPS.has(via))) {
            skipped = category;
            continue;
          }
        } else if (ancestor.type === "VariableDeclarator" && ancestor.id.type === "Identifier") name = ancestor.id.name;
        else if ((ancestor.type === "FunctionDeclaration" || ancestor.type === "ClassDeclaration") && ancestor.id) name = ancestor.id.name;
        else if (ancestor.type === "Property") name = propertyKey(ancestor as ESTree.ObjectProperty);
        category ??= named(name);
        // Skipped, not "default": a trigger inside a dialog still gets the dialog's limit.
        if (name && partOf(name, category) === "trigger") {
          trigger = category;
          skipped = category;
          continue;
        }
        // A `trigger` slot in a style object (`tv({ slots: { trigger } })`, `classNames={{ trigger }}`) is the button.
        if (isTriggerSlot(ancestor)) {
          trigger = "slot";
          continue;
        }
        if (ancestor.type !== "JSXElement" && category && (category === skipped || (trigger === "slot" && slotOverlay(category)))) continue;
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
    function checkStyleValue(property: string, value: ESTree.Node, press: boolean) {
      const raw = staticStyleValue(value);
      if (raw === null || typeof raw !== "string") return;
      const durations = durationsOf(property, raw);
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

    function checkLeaves(property: string, node: ESTree.Node, press: boolean) {
      if (node.type === "ObjectExpression") {
        for (const child of node.properties) {
          if (child.type !== "Property") continue;
          checkLeaves(property, child.value, press || propertyKey(child) === ":active");
        }
        return;
      }
      checkStyleValue(property, node, press);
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
        checkLeaves(property, node.value, press);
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

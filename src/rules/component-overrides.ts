import path from "node:path";
import { defineRule, type ESTree } from "@oxlint/plugins";
import { classMatcher } from "../utils/class-groups.ts";
import { classLoc, classLiteralsOfAttribute, DEFAULT_ATTRIBUTES, DEFAULT_CALLEES, splitClasses } from "../utils/classes.ts";
import { policyOfComponent } from "../utils/components.ts";
import type { ParsedModule, ResolveSettings } from "../utils/modules.ts";

interface Options {
  attributes?: string[];
  callees?: string[];
}

function attributeName(node: ESTree.JSXAttribute): string {
  return node.name.type === "JSXIdentifier" ? node.name.name : `${node.name.namespace.name}:${node.name.name.name}`;
}

/** Static string value of a JSX attribute, or `undefined` if it is computed. */
function staticValue(node: ESTree.JSXAttribute): string | undefined {
  const value = node.value;
  if (!value) return "true";
  if (value.type === "Literal") return String(value.value);
  if (value.type !== "JSXExpressionContainer") return undefined;
  const expr = value.expression;
  if (expr.type === "Literal" && expr.value !== null) return String(expr.value);
  if (expr.type === "TemplateLiteral" && expr.expressions.length === 0) return expr.quasis[0]?.value.cooked ?? undefined;
  return undefined;
}

function propertyName(property: ESTree.ObjectExpression["properties"][number]): string | null {
  if (property.type !== "Property" || property.computed) return null;
  if (property.key.type === "Identifier") return property.key.name;
  if (property.key.type === "Literal") return String(property.key.value);
  return null;
}

const list = (values: string[]) => values.map((value) => `\`${value}\``).join(", ");

export default defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Enforce the `@system-allow` annotations of a component: which classes, style properties and prop values call sites may pass.",
    },
    messages: {
      propNotAllowed: "`<{{ component }}>` doesn't accept `{{ prop }}` from call sites (see {{ file }}).",
      classNotAllowed:
        "`<{{ component }}>` only accepts {{ allowed }} classes. `{{ found }}` changes how it looks; use a prop or variant instead.",
      styleNotAllowed: "`<{{ component }}>` doesn't accept `style.{{ property }}`. Allowed: {{ allowed }}.",
      valueNotAllowed: "`<{{ component }}>` only accepts {{ prop }}={{ allowed }}, not `{{ found }}`.",
    },
    schema: [
      {
        type: "object",
        properties: {
          attributes: { type: "array", items: { type: "string" } },
          callees: { type: "array", items: { type: "string" } },
        },
        additionalProperties: false,
      },
    ],
  },
  create(context) {
    const options = (context.options[0] ?? {}) as Options;
    const classAttributes = options.attributes ?? DEFAULT_ATTRIBUTES;
    const callees = options.callees ?? DEFAULT_CALLEES;
    const settings = ((context.settings as Record<string, unknown>).system ?? {}) as ResolveSettings;
    const cwd = context.cwd;

    let current: ParsedModule | null = null;
    const getCurrent = (): ParsedModule => {
      current ??= {
        file: context.filename,
        text: context.sourceCode.text,
        program: context.sourceCode.ast as unknown as ESTree.Program,
        comments: context.sourceCode.getAllComments(),
      };
      return current;
    };

    return {
      JSXOpeningElement(node: ESTree.JSXOpeningElement) {
        if (node.name.type !== "JSXIdentifier" || !/^[A-Z]/.test(node.name.name)) return;
        const component = node.name.name;
        const resolved = policyOfComponent(getCurrent(), component, settings);
        if (!resolved) return;
        const { policy } = resolved;
        const file = path.relative(cwd, resolved.file) || path.basename(resolved.file);

        for (const attribute of node.attributes) {
          if (attribute.type !== "JSXAttribute") continue;
          const prop = attributeName(attribute);
          const allowed = policy.get(prop);
          if (!allowed || allowed.includes("*")) continue;

          if (allowed.length === 0 || allowed.includes("none")) {
            context.report({ messageId: "propNotAllowed", node: attribute, data: { component, prop, file } });
            continue;
          }

          if (classAttributes.includes(prop)) {
            const matches = classMatcher(allowed);
            for (const literal of classLiteralsOfAttribute(context, attribute, callees)) {
              for (const token of splitClasses(literal.value)) {
                if (matches(token.utility)) continue;
                context.report({
                  messageId: "classNotAllowed",
                  loc: classLoc(context, literal, token),
                  data: { component, allowed: list(allowed), found: token.raw },
                });
              }
            }
            continue;
          }

          if (prop === "style") {
            const value = attribute.value;
            if (value?.type !== "JSXExpressionContainer" || value.expression.type !== "ObjectExpression") continue;
            for (const property of value.expression.properties) {
              const name = propertyName(property);
              if (name === null || allowed.includes(name)) continue;
              context.report({
                messageId: "styleNotAllowed",
                node: property,
                data: { component, property: name, allowed: list(allowed) },
              });
            }
            continue;
          }

          const found = staticValue(attribute);
          if (found === undefined || allowed.includes(found)) continue;
          context.report({
            messageId: "valueNotAllowed",
            node: attribute,
            data: { component, prop, allowed: list(allowed), found },
          });
        }
      },
    };
  },
});

import { defineRule, type ESTree } from "@oxlint/plugins";
import { fileMatches } from "../utils/files.ts";

interface Options {
  /** Date libraries to report (package names, `*` globs). Replaces the default list. */
  libraries?: string[];
  /** Libraries to allow from the list, for example while a migration is in progress. */
  allow?: string[];
  /** Files where the libraries are fine (globs relative to the package root). */
  ignore?: string[];
}

const DEFAULT_LIBRARIES = [
  "moment",
  "moment-timezone",
  "dayjs",
  "date-fns",
  "date-fns-tz",
  "@date-fns/*",
  "luxon",
  "spacetime",
  "timeago.js",
];

/** What Temporal offers instead, per library. */
const HINTS: Record<string, string> = {
  moment: "Temporal is immutable and covers parsing, math (`add`, `until`, `round`) and formatting (`toLocaleString`)",
  "moment-timezone": "`Temporal.ZonedDateTime` handles time zones natively (`withTimeZone`, `timeZoneId`)",
  dayjs: "Temporal covers parsing, math (`add`, `until`, `round`) and formatting (`toLocaleString`) without plugins",
  "date-fns": "date-fns works on `Date`; Temporal has the same operations as methods (`add`, `subtract`, `until`, `since`, `round`, `compare`)",
  "date-fns-tz": "`Temporal.ZonedDateTime` handles time zones natively",
  "@date-fns/tz": "`Temporal.ZonedDateTime` handles time zones natively",
  luxon: "Temporal is the standard for what Luxon does (`ZonedDateTime`, `Duration`, `PlainDate`)",
};

function packageName(specifier: string): string {
  const parts = specifier.split("/");
  return specifier.startsWith("@") ? parts.slice(0, 2).join("/") : (parts[0] as string);
}

function globToRegExp(glob: string): RegExp {
  return new RegExp(`^${glob.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*")}$`);
}

export default defineRule({
  meta: {
    type: "suggestion",
    docs: {
      url: "https://github.com/iduuck/systomic/blob/main/docs/rules/prefer-temporal-over-libraries.md",
      description: "Use Temporal instead of date libraries (moment, dayjs, date-fns, luxon, …).",
    },
    messages: {
      library: "`{{ source }}`: use Temporal instead. {{ hint }}.",
    },
    schema: [
      {
        type: "object",
        properties: {
          libraries: { type: "array", items: { type: "string" } },
          allow: { type: "array", items: { type: "string" } },
          ignore: { type: "array", items: { type: "string" } },
        },
        additionalProperties: false,
      },
    ],
  },
  create(context) {
    const options = (context.options[0] ?? {}) as Options;
    if (fileMatches(context, options.ignore)) return {};
    const libraries = (options.libraries ?? DEFAULT_LIBRARIES).map(globToRegExp);
    const allow = (options.allow ?? []).map(globToRegExp);

    function check(source: string, node: ESTree.Node) {
      if (source.startsWith(".") || source.startsWith("/")) return;
      const name = packageName(source);
      if (!libraries.some((pattern) => pattern.test(name)) || allow.some((pattern) => pattern.test(name))) return;
      const hint = HINTS[name] ?? "Temporal covers parsing, math and formatting of dates and times";
      context.report({ messageId: "library", node, data: { source: name, hint } });
    }

    const literal = (node: ESTree.Node | null | undefined): string | null =>
      node?.type === "Literal" && typeof node.value === "string" ? node.value : null;

    return {
      ImportDeclaration(node: ESTree.ImportDeclaration) {
        if (node.importKind !== "type") check(node.source.value, node);
      },
      ExportNamedDeclaration(node: ESTree.ExportNamedDeclaration) {
        if (node.source && node.exportKind !== "type") check(node.source.value, node);
      },
      ExportAllDeclaration(node: ESTree.ExportAllDeclaration) {
        if (node.exportKind !== "type") check(node.source.value, node);
      },
      ImportExpression(node: ESTree.ImportExpression) {
        const source = literal(node.source as ESTree.Node);
        if (source) check(source, node);
      },
      CallExpression(node: ESTree.CallExpression) {
        if (node.callee.type !== "Identifier" || node.callee.name !== "require") return;
        const source = literal(node.arguments[0] as ESTree.Node | undefined);
        if (source) check(source, node);
      },
    };
  },
});

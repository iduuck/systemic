import path from "node:path";
import { describe, expect, it } from "vitest";
import rule from "../src/rules/component-overrides.ts";
import { parsePolicy } from "../src/utils/annotations.ts";
import { classMatcher } from "../src/utils/class-groups.ts";
import { ruleTester } from "./rule-tester.ts";

const filename = path.join(import.meta.dirname, "fixtures/src/app/page.tsx");
const ds = `import { Button, Card, Input, Tag } from "@/design-system";\n`;

describe("parsePolicy", () => {
  it("reads one line per prop and merges repeats", () => {
    const policy = parsePolicy("*\n * @systomic-allow className placement w-*\n * @systomic-allow style none\n * @systomic-allow className h-8 ");
    expect(Object.fromEntries(policy)).toEqual({ className: ["placement", "w-*", "h-8"], style: ["none"] });
  });
});

describe("classMatcher", () => {
  it("matches groups and globs", () => {
    const matches = classMatcher(["placement", "text-*"]);
    expect(["mt-2", "absolute", "col-span-2", "z-10", "text-sm", "hidden"].every(matches)).toBe(true);
    expect(["h-[52px]", "bg-red-500", "rounded-full", "p-2"].some(matches)).toBe(false);
  });
});

ruleTester.run("component-overrides", rule, {
  valid: [
    { filename, code: ds + `<Button className="mt-4 md:-mx-2 self-end" tone="danger" />` },
    { filename, code: ds + `<Card className="w-full max-w-md bg-muted" />` },
    { filename, code: ds + `<Tag style={{ width: 120, minWidth: 0 }} />` },
    { filename, code: ds + `<Input className="h-[52px] bg-red-500" style={{ color: "red" }} />` },
    // Computed values can't be checked.
    { filename, code: ds + `<Button className={classes} tone={tone} />` },
    // Locally declared components.
    {
      filename,
      code: `/** @systomic-allow className none */\nfunction Box() { return null; }\nconst el = <Box />;`,
    },
    // Packages that aren't installed are skipped.
    { filename, code: `import { Button } from "some-package";\n<Button className="bg-red-500" />` },
    // Packages outside the allow-list are not followed.
    {
      filename,
      code: `import { Button } from "@acme/ui";\n<Button className="bg-red-500" />`,
      settings: { systomic: { packages: ["@company/*"] } },
    },
    { filename, code: `import { Button } from "@acme/ui";\n<Button className="mt-2" />` },
    { filename, code: `import { Chip } from "@acme/source-ui";\n<Chip tone="neutral" />` },
  ],
  invalid: [
    // Published package: `exports` → `types` condition, re-export with `.js` extension → `.d.ts`.
    {
      filename,
      code: `import { Button } from "@acme/ui";\n<Button className="mt-2 bg-red-500" />`,
      errors: [{ messageId: "classNotAllowed" }],
    },
    // `./*` subpath pattern.
    {
      filename,
      code: `import { Button } from "@acme/ui/components/button";\n<Button className="rounded-full" />`,
      errors: [{ messageId: "classNotAllowed" }],
    },
    // Workspace package: `source` condition, `export *` into a `.tsx` file.
    {
      filename,
      code: `import { Chip } from "@acme/source-ui";\n<Chip tone="danger" />`,
      errors: [{ messageId: "valueNotAllowed" }],
    },
    // `source` points to files that aren't published, so `types` is used.
    {
      filename,
      code: `import { Avatar } from "@acme/published";\n<Avatar className="mt-2" />`,
      errors: [{ messageId: "propNotAllowed" }],
    },
    // No `exports`: `types` field, `declare const` + export list.
    {
      filename,
      code: `import { Panel } from "legacy-ui";\n<Panel style={{ height: 10 }} />`,
      errors: [{ messageId: "propNotAllowed" }],
    },
    // Allow-list match.
    {
      filename,
      code: `import { Button } from "@acme/ui";\n<Button className="bg-red-500" />`,
      settings: { systomic: { packages: ["@acme/*"] } },
      errors: [{ messageId: "classNotAllowed" }],
    },
    {
      filename,
      code: ds + `<Button className="mt-2 h-[52px] bg-red-500" />`,
      errors: [
        { messageId: "classNotAllowed", data: { component: "Button", allowed: "`placement`", found: "h-[52px]" } },
        { messageId: "classNotAllowed", data: { component: "Button", allowed: "`placement`", found: "bg-red-500" } },
      ],
    },
    {
      filename,
      code: ds + `<Button className={cn("mt-2", active && "rounded-full")} style={{ height: 52 }} tone="primary" />`,
      errors: [
        { messageId: "classNotAllowed" },
        { messageId: "propNotAllowed" },
        { messageId: "valueNotAllowed" },
      ],
    },
    {
      filename,
      code: ds + `<Tag style={{ width: 120, background: "red" }} />`,
      errors: [{ messageId: "styleNotAllowed" }],
    },
    {
      filename,
      code: ds + `<Card className="rounded-none" />`,
      errors: [{ messageId: "classNotAllowed" }],
    },
    {
      filename,
      code: `import { Button } from "../design-system/components/button";\n<Button className="text-red-500" />`,
      errors: [{ messageId: "classNotAllowed" }],
    },
    {
      filename,
      code: `/** @systomic-allow className none */\nexport const Box = () => null;\nconst el = <Box className="p-2" />;`,
      errors: [{ messageId: "propNotAllowed" }],
    },
  ],
});

const surface = `import * as stylex from "@stylexjs/stylex";\nimport { Surface } from "@/design-system";\n`;

ruleTester.run("component-overrides (styles)", rule, {
  valid: [
    { filename, code: surface + `<Surface style={{ marginTop: 8, position: "relative" }} />` },
    {
      filename,
      code: surface + `const s = stylex.create({ box: { width: 200, marginInline: "auto" } });\n<Surface xstyle={s.box} />`,
    },
    // Dynamic styles can't be checked.
    { filename, code: surface + `<Surface style={styleFromProps} />` },
  ],
  invalid: [
    {
      filename,
      code: surface + `<Surface style={{ marginTop: 8, height: 52, "background-color": "red" }} />`,
      errors: [
        { messageId: "styleNotAllowed", data: { component: "Surface", property: "height", prop: "style", allowed: "`placement`" } },
        { messageId: "styleNotAllowed", data: { component: "Surface", property: "backgroundColor", prop: "style", allowed: "`placement`" } },
      ],
    },
    {
      // StyleX: resolved through `stylex.create`, conditional and array values, reported once per property.
      filename,
      code:
        surface +
        `const s = stylex.create({ box: { width: 200, color: { default: "red", ":hover": "blue" } }, alt: { color: "green" } });\n<Surface xstyle={[s.box, active && s.alt]} />`,
      errors: [{ messageId: "styleNotAllowed", data: { component: "Surface", property: "color", prop: "xstyle", allowed: "`layout`" } }],
    },
    {
      // `{...stylex.props()}` is governed by the `style` annotation.
      filename,
      code: surface + `const s = stylex.create({ box: { borderRadius: 8 } });\n<Surface {...stylex.props(s.box)} />`,
      errors: [{ messageId: "styleNotAllowed", data: { component: "Surface", property: "borderRadius", prop: "style", allowed: "`placement`" } }],
    },
    {
      filename,
      code: ds + `const s = stylex.create({ box: { marginTop: 8 } });\n<Button {...stylex.props(s.box)} />`.replace("const s", `import * as stylex from "@stylexjs/stylex";\nconst s`),
      errors: [{ messageId: "propNotAllowed" }],
    },
  ],
});

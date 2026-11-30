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
    const policy = parsePolicy("*\n * @system-allow className placement w-*\n * @system-allow style none\n * @system-allow className h-8 ");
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
      code: `/** @system-allow className none */\nfunction Box() { return null; }\nconst el = <Box />;`,
    },
    // Unrelated imports are not followed.
    { filename, code: `import { Button } from "some-package";\n<Button className="bg-red-500" />` },
  ],
  invalid: [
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
      code: `/** @system-allow className none */\nexport const Box = () => null;\nconst el = <Box className="p-2" />;`,
      errors: [{ messageId: "propNotAllowed" }],
    },
  ],
});

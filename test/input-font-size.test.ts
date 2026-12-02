import path from "node:path";
import { describe, expect, it } from "vitest";
import rule from "../src/rules/input-font-size.ts";
import { parseClass } from "../src/utils/classes.ts";
import { cssLengthToPx, fontShorthandSize, mobileFontSize, tailwindFontSize } from "../src/utils/font-size.ts";
import { ruleTester } from "./rule-tester.ts";

describe("font sizes", () => {
  it("parses Tailwind sizes", () => {
    expect(tailwindFontSize("text-sm")).toBe(14);
    expect(tailwindFontSize("text-sm/6")).toBe(14);
    expect(tailwindFontSize("text-[15px]")).toBe(15);
    expect(tailwindFontSize("text-[0.875rem]")).toBe(14);
    expect(tailwindFontSize("text-body", { body: 16 })).toBe(16);
    expect(tailwindFontSize("text-red-500")).toBeUndefined();
    expect(tailwindFontSize("text-center")).toBeUndefined();
    expect(tailwindFontSize("text-[#fff]")).toBeUndefined();
    expect(tailwindFontSize("text-(length:--size)")).toBeNull();
  });

  it("picks the size that applies on phones", () => {
    const size = (classes: string) => mobileFontSize(classes.split(" ").map((raw) => parseClass(raw)))?.px;
    expect(size("text-base md:text-sm")).toBe(16);
    expect(size("text-sm md:text-base")).toBe(14);
    expect(size("text-base max-md:text-sm")).toBe(14);
    expect(size("text-base placeholder:text-xs")).toBe(16);
    expect(size("text-base focus:text-sm")).toBe(14);
    expect(size("p-2 text-red-500")).toBeUndefined();
  });

  it("parses CSS lengths", () => {
    expect(cssLengthToPx("0.875rem")).toBe(14);
    expect(cssLengthToPx("12pt")).toBe(16);
    expect(cssLengthToPx(14)).toBe(14);
    expect(cssLengthToPx("1em")).toBeNull();
    expect(fontShorthandSize("500 14px/1.5 Inter")).toBe(14);
  });
});

const filename = path.join(import.meta.dirname, "fixtures/src/app/page.tsx");
const stylex = `import * as stylex from "@stylexjs/stylex";\n`;

ruleTester.run("input-font-size", rule, {
  valid: [
    `<input className="text-base md:text-sm" />`,
    `<input className="text-[16px] sm:text-sm" />`,
    `<textarea className="text-lg" />`,
    // No size: inherits, unknown.
    `<input className="border" />`,
    // Not a text field.
    `<input type="checkbox" className="text-sm" />`,
    `<button className="text-sm" />`,
    // Only on larger screens / only the placeholder.
    `<input className="md:text-sm placeholder:text-xs" />`,
    `<input style={{ fontSize: 16 }} className="text-sm" />`,
    `<input style={{ fontSize: "1rem" }} />`,
    stylex + `const s = stylex.create({ field: { fontSize: { default: 16, "@media (min-width: 768px)": 14 } } });\n<input {...stylex.props(s.field)} />`,
    // Own size wins over the parent.
    `<form className="text-sm"><input className="text-base md:text-sm" /></form>`,
    // Components without overrides decide themselves.
    `<Input />`,
    `<Input className="w-full" />`,
    { filename, code: `import styles from "./field.module.css";\n<input className={styles.fieldOk} />` },
    { code: `<input className="text-body" />`, options: [{ fontSizes: { body: 16 } }] },
  ],
  invalid: [
    {
      code: `<input className="w-full text-sm" />`,
      errors: [
        {
          messageId: "tooSmall",
          data: { found: "text-sm", element: "input", px: "14", hint: " (`text-base md:text-sm`)" },
          suggestions: [{ messageId: "useBase", data: { replacement: "text-base md:text-sm" }, output: `<input className="w-full text-base md:text-sm" />` }],
        },
      ],
    },
    {
      code: `<textarea className={cn("text-xs", className)} />`,
      errors: [{ messageId: "tooSmall", data: { found: "text-xs", element: "textarea", px: "12", hint: " (`text-base md:text-xs`)" } }],
    },
    { code: `<select className="text-base max-sm:text-sm" />`, errors: [{ messageId: "tooSmall", suggestions: [] }] },
    { code: `<input className="text-base focus:text-sm" />`, errors: 1 },
    { code: `<div contentEditable className="text-sm" />`, errors: 1 },
    { code: `<Input className="text-sm" />`, errors: [{ messageId: "tooSmall", data: { found: "text-sm", element: "`<Input>`", px: "14", hint: " (`text-base md:text-sm`)" } }] },
    { code: `<Form.TextField className="text-[15px]" />`, errors: 1 },
    { code: `<input style={{ fontSize: 14 }} />`, errors: [{ messageId: "tooSmall", data: { found: "fontSize: 14", element: "input", px: "14", hint: "" } }] },
    { code: `<input style={{ font: "500 0.875rem/1.5 Inter" }} />`, errors: 1 },
    {
      code: stylex + `const s = stylex.create({ field: { fontSize: { default: 14, "@media (min-width: 768px)": 14 } } });\n<input {...stylex.props(s.field)} />`,
      errors: 1,
    },
    {
      code: stylex + `const s = stylex.create({ field: { fontSize: { default: 16, "@media (max-width: 640px)": "0.875rem" } } });\n<input {...stylex.props(s.field)} />`,
      errors: 1,
    },
    {
      // Inherited from the parent.
      code: `<form className="space-y-2 text-sm"><label><input className="border" /></label></form>`,
      errors: [{ messageId: "inherited", data: { found: "text-sm", element: "input", px: "14", hint: "" } }],
    },
    { filename, code: `import styles from "./field.module.css";\n<input className={styles.field} />`, errors: 1 },
    { code: `const field = "text-sm";\n<input className={field} />`, errors: [{ messageId: "tooSmall", suggestions: [] }] },
  ],
});

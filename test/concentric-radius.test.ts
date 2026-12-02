import rule from "../src/rules/concentric-radius.ts";
import { ruleTester } from "./rule-tester.ts";

const stylex = `import * as stylex from "@stylexjs/stylex";\n`;

ruleTester.run("concentric-radius", rule, {
  valid: [
    // 12 − 4 = 8.
    `<div className="rounded-xl p-1"><div className="rounded-lg" /></div>`,
    // 12 − 4 − 1 (border) = 7 isn't on the scale: md (6) and lg (8) are 1px off, both pass.
    `<div className="rounded-xl border p-1"><div className="rounded-md" /></div>`,
    `<div className="rounded-xl border p-1"><div className="rounded-[7px]" /></div>`,
    // Padding as large as the radius or more: the corners aren't nested visually.
    `<div className="rounded-lg p-4"><img className="rounded-md" /></div>`,
    // No padding, uneven padding, unknown values.
    `<div className="rounded-xl overflow-hidden"><img className="rounded-md" /></div>`,
    `<div className="rounded-xl px-2 py-1"><div className="rounded-md" /></div>`,
    `<div className="rounded-(--radius-card) p-1"><div className="rounded-md" /></div>`,
    `<div className="rounded-xl p-1"><div className="rounded-(--radius-item)" /></div>`,
    // Inner corners that are deliberately none or full.
    `<div className="rounded-xl p-1"><div className="rounded-full" /><div className="rounded-none" /></div>`,
    // Variants aren't compared.
    `<div className="rounded-xl p-1"><div className="hover:rounded-md rounded-lg" /></div>`,
    // Grandchildren aren't inside the padding directly.
    `<div className="rounded-xl p-1"><div><div className="rounded-md" /></div></div>`,
    // Styles and StyleX.
    `<div style={{ borderRadius: 50, padding: 20 }}><div style={{ borderRadius: 30 }} /></div>`,
    `<div className="rounded-[50px] p-5"><div className="rounded-4xl" /></div>`,
    stylex + `const styles = stylex.create({ outer: { borderRadius: 16, padding: 4 }, inner: { borderRadius: 12 } });\n<div {...stylex.props(styles.outer)}><div {...stylex.props(styles.inner)} /></div>`,
  ],
  invalid: [
    {
      code: `<div className="rounded-xl p-1"><div className="rounded-md" /></div>`,
      errors: [
        {
          messageId: "notConcentric",
          data: { found: "rounded-md", px: "6px", outer: "12px", inset: "4px", expected: "8px", replacement: "rounded-lg" },
          suggestions: [{ messageId: "replace", data: { replacement: "rounded-lg" }, output: `<div className="rounded-xl p-1"><div className="rounded-lg" /></div>` }],
        },
      ],
    },
    // Menu items in a mapped list, corner classes kept.
    {
      code: `<Menu.Popup className="rounded-lg p-1">{items.map((item) => <Menu.Item className="rounded-lg rounded-t-md">{item}</Menu.Item>)}</Menu.Popup>`,
      errors: [
        { messageId: "notConcentric", data: { found: "rounded-lg", px: "8px", outer: "8px", inset: "4px", expected: "4px", replacement: "rounded-sm" } },
        { messageId: "notConcentric", data: { found: "rounded-t-md", px: "6px", outer: "8px", inset: "4px", expected: "4px", replacement: "rounded-t-sm" } },
      ],
    },
    // Off the scale (no step within 2px): arbitrary value.
    {
      code: `<div className="rounded-[50px] p-[10px]">{open && <div className="rounded-4xl" />}</div>`,
      errors: [{ messageId: "notConcentric", data: { found: "rounded-4xl", px: "32px", outer: "50px", inset: "10px", expected: "40px", replacement: "rounded-[40px]" } }],
    },
    // Through cn() and a custom radius scale. 20 − 6 = 14 sits between xl and 2xl: either passes, the fix picks the tighter one.
    {
      code: `<Card className={cn("rounded-card p-1.5", className)}><div className="rounded-md" /></Card>`,
      options: [{ radii: { card: 20 } }],
      errors: [{ messageId: "notConcentric", data: { found: "rounded-md", px: "6px", outer: "20px", inset: "6px", expected: "14px", replacement: "rounded-xl" } }],
    },
    // Styles.
    {
      code: `<div style={{ borderRadius: 50, padding: 20 }}><div style={{ borderRadius: 24 }} /></div>`,
      errors: [
        {
          messageId: "notConcentric",
          data: { found: "borderRadius: 24", px: "24px", outer: "50px", inset: "20px", expected: "30px", replacement: "borderRadius: 30" },
          suggestions: [{ messageId: "replace", data: { replacement: "borderRadius: 30" }, output: `<div style={{ borderRadius: 50, padding: 20 }}><div style={{ borderRadius: 30 }} /></div>` }],
        },
      ],
    },
    {
      code: stylex + `const styles = stylex.create({ outer: { borderRadius: "1rem", padding: "4px", borderWidth: 1 }, inner: { borderRadius: "8px" } });\n<div {...stylex.props(styles.outer)}><div {...stylex.props(styles.inner)} /></div>`,
      errors: [{ messageId: "notConcentric", data: { found: 'borderRadius: "8px"', px: "8px", outer: "16px", inset: "5px", expected: "11px", replacement: 'borderRadius: "11px"' } }],
    },
  ],
});

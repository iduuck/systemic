import rule from "../src/rules/focus-visible.ts";
import { ruleTester } from "./rule-tester.ts";

ruleTester.run("focus-visible", rule, {
  valid: [
    `<button className="focus-visible:ring-2" />`,
    `<div className="focus-within:ring-2" />`,
    `<input className="focus:ring-2" />`,
    `<a className={cn("group-focus-visible:underline", active && "peer-focus-visible:text-primary")} />`,
    { code: `<Field className="focus:ring-2" />`, options: [{ ignoreElements: ["Field"] }] },
    `const label = "focus:ring-2";`,
  ],
  invalid: [
    {
      code: `<button className="p-2 focus:ring-2" />`,
      output: `<button className="p-2 focus-visible:ring-2" />`,
      errors: [{ messageId: "useFocusVisible", data: { found: "focus:ring-2", replacement: "focus-visible:ring-2" } }],
    },
    {
      code: `<a className={cn("md:focus:outline-none", open ? "group-focus:underline" : "peer-focus/item:text-primary")} />`,
      output: `<a className={cn("md:focus-visible:outline-none", open ? "group-focus-visible:underline" : "peer-focus-visible/item:text-primary")} />`,
      errors: 3,
    },
    {
      code: "const styles = cva(`focus:ring-2 ${base}`, { variants: { tone: { ghost: \"focus:bg-muted\" } } });",
      output: "const styles = cva(`focus-visible:ring-2 ${base}`, { variants: { tone: { ghost: \"focus-visible:bg-muted\" } } });",
      errors: 2,
    },
    {
      code: `<input className="focus:ring-2" />`,
      options: [{ ignoreElements: [] }],
      output: `<input className="focus-visible:ring-2" />`,
      errors: 1,
    },
  ],
});

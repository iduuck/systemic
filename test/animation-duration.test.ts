import { describe, expect, it } from "vitest";
import rule from "../src/rules/animation-duration.ts";
import { categoryOfName, durationsOf, tailwindDuration } from "../src/utils/durations.ts";
import { ruleTester } from "./rule-tester.ts";

const stylex = `import * as stylex from "@stylexjs/stylex";\n`;

describe("durations", () => {
  it("reads durations, not delays, and skips loops", () => {
    expect(durationsOf("transition", "opacity 150ms ease 50ms, transform .4s")).toEqual([
      { ms: 150, raw: "150ms" },
      { ms: 400, raw: ".4s" },
    ]);
    expect(durationsOf("animation", "spin 1s linear infinite")).toEqual([]);
    // Commas inside functions don't split the shorthand.
    expect(durationsOf("animation", "pulse calc(1200ms * var(--speed, 1)) ease-in-out infinite")).toEqual([]);
    expect(durationsOf("transition", "transform calc(400ms * var(--speed, 1)) var(--ease, ease) 100ms").map((d) => d.ms)).toEqual([400]);
    expect(durationsOf("transitionDuration", "150ms, 200ms").map((d) => d.ms)).toEqual([150, 200]);
    expect(durationsOf("transition", "opacity var(--duration-fast)")).toEqual([]);
    // `animation-iteration-count` per item, repeating like CSS lists.
    expect(durationsOf("animationDuration", "2s", "infinite")).toEqual([]);
    expect(durationsOf("animationDuration", "200ms, 2s", "infinite, 1").map((d) => d.ms)).toEqual([2000]);
    expect(durationsOf("animationDuration", "2s, 1s, 3s", "infinite, 1").map((d) => d.ms)).toEqual([1000]);
    expect(durationsOf("animation", "pulse 2s", "infinite")).toEqual([]);
  });
  it("reads Tailwind durations", () => {
    expect([tailwindDuration("duration-500"), tailwindDuration("duration-[0.4s]"), tailwindDuration("duration-(--slow)")]).toEqual([500, 400, null]);
  });
  it("names categories by word", () => {
    expect(["DropdownMenu.Content", "AlertDialogContent", "BottomSheet", "toastVariants", "TooltipContent", "CommandDialog", "selectedRow"].map(categoryOfName)).toEqual([
      "dropdown", "modal", "modal", "toast", "tooltip", "modal", null,
    ]);
  });
});

ruleTester.run("animation-duration", rule, {
  valid: [
    `<div className="transition-opacity duration-200" />`,
    `<button className="transition-transform duration-150 active:scale-95" />`,
    `<DropdownMenu.Content className="duration-200" />`,
    `<Dialog.Content className="data-[state=open]:duration-500" />`,
    `<Toast className="duration-[400ms]" />`,
    // Looping animations, tokens and delays.
    `<div className="animate-spin duration-1000" />`,
    `<div className="duration-(--duration-slow) delay-700" />`,
    `<div style={{ transition: "opacity 200ms ease 600ms" }} />`,
    `<div style={{ animation: "pulse 2s infinite" }} />`,
    `<div style={{ animationDuration: "2s", animationIterationCount: "infinite" }} />`,
    `<div style={{ "animation-duration": "2s", "animation-iteration-count": "infinite" }} />`,
    `<div style={{ animation: "pulse 2s", animationIterationCount: "infinite" }} />`,
    stylex + `const pulse = stylex.keyframes({}); const styles = stylex.create({ root: { animationDuration: "2s", animationIterationCount: "infinite", animationName: pulse } });`,
    // Modal by its component, variable or role.
    `function DialogContent() { return <div className="duration-500" />; }`,
    `const sheetVariants = cva("transition duration-500");`,
    `<div role="dialog" style={{ transitionDuration: "450ms" }} />`,
    // Motion.
    `<motion.div animate={{ opacity: 1 }} transition={{ duration: 0.2 }} />`,
    `<motion.div animate={{ rotate: 360 }} transition={{ duration: 2, repeat: Infinity }} />`,
    `<Dialog.Popup render={<motion.div transition={{ duration: 0.45 }} />} />`,
    // Configured.
    { code: `<CommandPalette className="duration-500" />`, options: [{ components: { CommandPalette: "modal" } }] },
    { code: `<div className="duration-500" />`, options: [{ limits: { default: 500 } }] },
    { code: `<div className="duration-700" />`, options: [{ ignore: ["**/*.tsx"] }] },
  ],
  invalid: [
    {
      code: `<div className="transition-opacity duration-500" />`,
      errors: [
        {
          messageId: "tooLong",
          data: { found: "duration-500", ms: "500ms", label: "UI animations", limit: "300" },
          suggestions: [{ messageId: "shorten", data: { replacement: "`duration-300`" }, output: `<div className="transition-opacity duration-300" />` }],
        },
      ],
    },
    {
      code: `<button className="transition-transform duration-300 active:scale-95" />`,
      errors: [{ messageId: "tooLong", data: { found: "duration-300", ms: "300ms", label: "Press feedback", limit: "160" } }],
    },
    {
      code: `<DropdownMenu.Content className="data-[state=open]:duration-[400ms]" />`,
      errors: [
        {
          messageId: "tooLong",
          data: { found: "data-[state=open]:duration-[400ms]", ms: "400ms", label: "Dropdowns, selects and menus", limit: "250" },
          suggestions: [{ messageId: "shorten", data: { replacement: "`data-[state=open]:duration-250`" }, output: `<DropdownMenu.Content className="data-[state=open]:duration-250" />` }],
        },
      ],
    },
    {
      code: `<TooltipContent className="duration-300" />`,
      errors: [{ messageId: "tooLong", data: { found: "duration-300", ms: "300ms", label: "Tooltips", limit: "200" } }],
    },
    {
      code: `<Dialog.Content className="duration-700" />`,
      errors: [{ messageId: "tooLong", data: { found: "duration-700", ms: "700ms", label: "Modals, drawers and sheets", limit: "500" } }],
    },
    // Inline styles and StyleX.
    {
      code: `<div style={{ transition: "transform 400ms ease-out" }} />`,
      errors: [
        {
          messageId: "tooLong",
          suggestions: [{ messageId: "shorten", data: { replacement: "`transform 300ms ease-out`" }, output: `<div style={{ transition: "transform 300ms ease-out" }} />` }],
        },
      ],
    },
    {
      code: stylex + `const styles = stylex.create({ tooltip: { transitionDuration: "300ms" }, button: { transitionDuration: { default: "200ms", ":active": "200ms" } } });`,
      errors: [
        { messageId: "tooLong", data: { found: 'transitionDuration: "300ms"', ms: "300ms", label: "Tooltips", limit: "200" } },
        { messageId: "tooLong", data: { found: 'transitionDuration: "200ms"', ms: "200ms", label: "Press feedback", limit: "160" } },
      ],
    },
    // A finite iteration count is still a UI animation; a later shorthand resets the count, the last count wins.
    {
      code: `<div style={{ animationDuration: "2s", animationIterationCount: 2 }} />`,
      errors: [{ messageId: "tooLong", data: { found: 'animationDuration: "2s"', ms: "2000ms", label: "UI animations", limit: "300" } }],
    },
    {
      code: `<div style={{ animationIterationCount: "infinite", animation: "pulse 2s" }} />`,
      errors: [{ messageId: "tooLong", data: { found: 'animation: "pulse 2s"', ms: "2000ms", label: "UI animations", limit: "300" } }],
    },
    {
      code: `<div style={{ animationDuration: "2s", animationIterationCount: "infinite", "animation-iteration-count": 1 }} />`,
      errors: [{ messageId: "tooLong", data: { found: 'animationDuration: "2s"', ms: "2000ms", label: "UI animations", limit: "300" } }],
    },
    // Motion (seconds), including variables and nested transitions.
    {
      code: `<motion.div animate={{ opacity: 1 }} transition={{ duration: 0.6 }} />`,
      errors: [
        {
          messageId: "tooLong",
          data: { found: "duration: 0.6", ms: "600ms", label: "UI animations", limit: "300" },
          suggestions: [{ messageId: "shorten", data: { replacement: "`duration: 0.3`" }, output: `<motion.div animate={{ opacity: 1 }} transition={{ duration: 0.3 }} />` }],
        },
      ],
    },
    {
      code: `const slow = { type: "spring", visualDuration: 0.5 };\n<motion.div transition={slow} />`,
      errors: [{ messageId: "tooLong", data: { found: "visualDuration: 0.5", ms: "500ms", label: "UI animations", limit: "300" } }],
    },
    {
      code: `<motion.button whileTap={{ scale: 0.95, transition: { duration: 0.2 } }} animate={{ x: 0, transition: { opacity: { duration: 0.4 } } }} />`,
      errors: [
        { messageId: "tooLong", data: { found: "duration: 0.2", ms: "200ms", label: "Press feedback", limit: "160" } },
        { messageId: "tooLong", data: { found: "duration: 0.4", ms: "400ms", label: "UI animations", limit: "300" } },
      ],
    },
  ],
});

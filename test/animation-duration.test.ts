import { describe, expect, it } from "vitest";
import rule from "../src/rules/animation-duration.ts";
import { animationCascade, categoryOfName, durationsOf, tailwindDuration } from "../src/utils/durations.ts";
import { ruleTester } from "./rule-tester.ts";

const stylex = `import * as stylex from "@stylexjs/stylex";\n`;
/** The cascade of a single `animation-iteration-count`. */
const counts = (value: string) => animationCascade([{ property: "animation-iteration-count", value }]);

describe("durations", () => {
  it("reads durations, not delays, and skips loops", () => {
    expect(durationsOf("transition", "opacity 150ms ease 50ms, transform .4s")).toEqual([
      { ms: 150, raw: "150ms", offset: 8 },
      { ms: 400, raw: ".4s", offset: 35 },
    ]);
    expect(durationsOf("animation", "spin 1s linear infinite")).toEqual([]);
    // Commas inside functions don't split the shorthand.
    expect(durationsOf("animation", "pulse calc(1200ms * var(--speed, 1)) ease-in-out infinite")).toEqual([]);
    expect(durationsOf("transition", "transform calc(400ms * var(--speed, 1)) var(--ease, ease) 100ms").map((d) => d.ms)).toEqual([400]);
    expect(durationsOf("transitionDuration", "150ms, 200ms").map((d) => d.ms)).toEqual([150, 200]);
    expect(durationsOf("transition", "opacity var(--duration-fast)")).toEqual([]);
    // `animation-iteration-count` per item, repeating like CSS lists.
    expect(durationsOf("animationDuration", "2s", counts("infinite"))).toEqual([]);
    expect(durationsOf("animationDuration", "200ms, 2s", counts("infinite, 1")).map((d) => d.ms)).toEqual([2000]);
    expect(durationsOf("animationDuration", "2s, 1s, 3s", counts("infinite, 1")).map((d) => d.ms)).toEqual([1000]);
    expect(durationsOf("animation", "pulse 2s", counts("infinite"))).toEqual([]);
    // Only the whole keyword loops; `var()` is unknown, so not a loop.
    expect(durationsOf("animationDuration", "2s", counts(" INFINITE ")).map((d) => d.ms)).toEqual([]);
    expect(durationsOf("animationDuration", "2s", counts("var(--infinite-count, 1)")).map((d) => d.ms)).toEqual([2000]);
    expect(durationsOf("animation", "pulse 2s var(--infinite-count)").map((d) => d.ms)).toEqual([2000]);
    // Offsets point at the item, so equal times in a list stay apart.
    expect(durationsOf("animationDuration", "2s, 2s", counts("infinite, 1"))).toEqual([{ ms: 2000, raw: "2s", offset: 4 }]);
  });
  it("matches durations and counts to the animations of animation-name", () => {
    const cascade = animationCascade;
    // Two names: the single duration repeats, the second animation runs once.
    expect(durationsOf("animation-duration", "2s", cascade([
      { property: "animation-name", value: "a, b" },
      { property: "animation-iteration-count", value: "infinite, 1" },
    ])).map((d) => d.ms)).toEqual([2000]);
    // One name: the extra duration is unused.
    expect(durationsOf("animationDuration", "2s, 9s", cascade([
      { property: "animationName", value: "a" },
      { property: "animationIterationCount", value: "infinite" },
    ]))).toEqual([]);
    // Last declaration wins, in both directions, and `!important` beats order.
    expect(cascade([{ property: "animation", value: "glow 2s infinite" }, { property: "animation-iteration-count", value: "1" }]).loops).toEqual([false]);
    expect(cascade([{ property: "animation-iteration-count", value: "1" }, { property: "animation", value: "glow 2s infinite" }]).loops).toEqual([true]);
    expect(cascade([{ property: "animation", value: "fade 2s", important: true }, { property: "animation-iteration-count", value: "infinite" }]).loops).toEqual([false]);
    expect(cascade([{ property: "animation", value: "fade 2s" }, { property: "animation-iteration-count", value: "infinite", important: true }, { property: "animation-iteration-count", value: "1" }]).loops).toEqual([true]);
    // Unknown values (spreads, `var()`) are not loops and fall back to the duration list.
    expect(cascade([{ property: "animation-iteration-count", value: "infinite" }, { property: "animation", value: null }])).toEqual({ names: undefined, loops: [] });
    expect(cascade([{ property: "animation-name", value: "var(--names)" }]).names).toBeUndefined();
    // Branch lists whose merged length would exceed 1000 (lcm(31, 37) = 1147) are unknown, not cut short.
    expect(cascade([{ property: "animation-iteration-count", value: [Array(31).fill("infinite").join(","), Array(37).fill("infinite").join(",")] }]).loops).toEqual([]);
    // A `var()` in the count list can expand to several counts, so the whole list is unknown.
    expect(cascade([{ property: "animation-iteration-count", value: "var(--counts, 1, 1), infinite" }]).loops).toEqual([]);
    expect(durationsOf("animation-duration", "100ms, 2s, 100ms", cascade([
      { property: "animation-name", value: "a, b, c" },
      { property: "animation-iteration-count", value: "var(--counts, 1, 1), infinite" },
    ])).map((d) => d.ms)).toEqual([100, 2000, 100]);
    expect(durationsOf("animationDuration", "100ms, 2s", counts("var(--counts), infinite")).map((d) => d.ms)).toEqual([100, 2000]);
    // In the shorthand, a `var()` can't cancel the item's literal `infinite`.
    expect(durationsOf("animation", "var(--spin) 1s linear infinite")).toEqual([]);
    expect(durationsOf("animation", "spin 1s var(--ease) infinite")).toEqual([]);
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
    // A shorthand's own `infinite` survives an unknown spread (it rarely sets the count, and resetting `animation` drops the duration too).
    `function Spinner({ style }) { return <div style={{ animation: "spin 1s linear infinite", ...style }} />; }`,
    // Looping animations, tokens and delays.
    `<div className="animate-spin duration-1000" />`,
    `<div className="duration-(--duration-slow) delay-700" />`,
    `<div style={{ transition: "opacity 200ms ease 600ms" }} />`,
    `<div style={{ animation: "pulse 2s infinite" }} />`,
    `<div style={{ animationDuration: "2s", animationIterationCount: "infinite" }} />`,
    `<div style={{ "animation-duration": "2s", "animation-iteration-count": "infinite" }} />`,
    `<div style={{ animation: "pulse 2s", animationIterationCount: "infinite" }} />`,
    stylex + `const pulse = stylex.keyframes({}); const styles = stylex.create({ root: { animationDuration: "2s", animationIterationCount: "infinite", animationName: pulse } });`,
    // Durations beyond the animation-name list are unused.
    `<div style={{ animationName: "a", animationDuration: "2s, 9s", animationIterationCount: "infinite" }} />`,
    // A later count wins over the shorthand's, and the other way round.
    `<div style={{ animationIterationCount: 1, animation: "pulse 2s infinite" }} />`,
    // StyleX conditional counts loop when every branch does.
    stylex + `const styles = stylex.create({ root: { animationDuration: "2s", animationIterationCount: { default: "infinite", ":hover": "infinite" } } });`,
    // Spreads of static objects are resolved.
    `const loop = { animationIterationCount: "infinite" }; <div style={{ animationDuration: "2s", ...loop }} />;`,
    `<div style={{ animationDuration: "2s", animationIterationCount: 1, ...{ animationIterationCount: "infinite" } }} />`,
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
    // The name list sets the number of animations: `b` runs once with the repeated 2s.
    {
      code: `<div style={{ animationName: "a, b", animationDuration: "2s", animationIterationCount: "infinite, 1" }} />`,
      errors: [{ messageId: "tooLong", data: { found: 'animationDuration: "2s"', ms: "2000ms", label: "UI animations", limit: "300" } }],
    },
    // A later count of 1 overrides `infinite` in the shorthand.
    {
      code: `<div style={{ animation: "pulse 2s infinite", animationIterationCount: 1 }} />`,
      errors: [{ messageId: "tooLong", data: { found: 'animation: "pulse 2s infinite"', ms: "2000ms", label: "UI animations", limit: "300" } }],
    },
    // A StyleX count that is finite in one branch still runs once there.
    {
      code: stylex + `const styles = stylex.create({ root: { animationDuration: "2s", animationIterationCount: { default: "infinite", ":hover": 1 } } });`,
      errors: [{ messageId: "tooLong", data: { found: 'animationDuration: "2s"', ms: "2000ms", label: "UI animations", limit: "300" } }],
    },
    // A later spread overrides the count; an unknown spread makes it unknown.
    {
      code: `<div style={{ animationDuration: "2s", animationIterationCount: "infinite", ...{ animationIterationCount: 1 } }} />`,
      errors: [{ messageId: "tooLong", data: { found: 'animationDuration: "2s"', ms: "2000ms", label: "UI animations", limit: "300" } }],
    },
    {
      code: `function A(props) { return <div style={{ animationDuration: "2s", animationIterationCount: "infinite", ...props.style }} />; }`,
      errors: [{ messageId: "tooLong", data: { found: 'animationDuration: "2s"', ms: "2000ms", label: "UI animations", limit: "300" } }],
    },
    // A StyleX conditional shorthand: each branch keeps its own count, so only the finite branch is reported.
    {
      code: stylex + `const styles = stylex.create({ root: { animation: { default: "spin 1s linear infinite", ":hover": "fade 2s" } } });`,
      errors: [{ messageId: "tooLong", data: { found: 'animation: "fade 2s"', ms: "2000ms", label: "UI animations", limit: "300" } }],
    },
    // A conditional spread may not apply, so its count is unknown.
    {
      code: `function A({ spinning }) { return <div style={{ animationDuration: "2s", ...(spinning && { animationIterationCount: "infinite" }) }} />; }`,
      errors: [{ messageId: "tooLong", data: { found: 'animationDuration: "2s"', ms: "2000ms", label: "UI animations", limit: "300" } }],
    },
    {
      code: `function A({ spinning }) { return <div style={{ animationDuration: "2s", ...(spinning ? { animationIterationCount: "infinite" } : null) }} />; }`,
      errors: [{ messageId: "tooLong", data: { found: 'animationDuration: "2s"', ms: "2000ms", label: "UI animations", limit: "300" } }],
    },
    // Spreading the same object again restores its count.
    {
      code: `const finite = { animationIterationCount: 1 }; const A = () => <div style={{ ...finite, animationIterationCount: "infinite", ...finite, animationDuration: "2s" }} />;`,
      errors: [{ messageId: "tooLong", data: { found: 'animationDuration: "2s"', ms: "2000ms", label: "UI animations", limit: "300" } }],
    },
    // `infinite` inside a custom property name is not the keyword.
    {
      code: `<div style={{ animationDuration: "2s", animationIterationCount: "var(--infinite-count, 1)" }} />`,
      errors: [{ messageId: "tooLong", data: { found: 'animationDuration: "2s"', ms: "2000ms", label: "UI animations", limit: "300" } }],
    },
    // The suggestion shortens the reported item, not the first equal time.
    {
      code: `<div style={{ animationDuration: "2s, 2s", animationIterationCount: "infinite, 1" }} />`,
      errors: [
        {
          messageId: "tooLong",
          data: { found: 'animationDuration: "2s, 2s"', ms: "2000ms", label: "UI animations", limit: "300" },
          suggestions: [{ messageId: "shorten", data: { replacement: "`2s, 300ms`" }, output: `<div style={{ animationDuration: "2s, 300ms", animationIterationCount: "infinite, 1" }} />` }],
        },
      ],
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

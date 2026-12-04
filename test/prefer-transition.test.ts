import rule from "../src/suggestions/prefer-transition.ts";
import { ruleTester } from "./rule-tester.ts";

const stylex = `import * as stylex from "@stylexjs/stylex";\n`;

ruleTester.run("prefer-transition", rule, {
  valid: [
    // StyleX: the count for the same condition loops.
    stylex +
      `const s = stylex.create({ dot: { animationName: { default: "none", ":where([data-open])": glow }, animationIterationCount: { default: 1, ":where([data-open])": "infinite" } } });`,
    // Shorthands that name no keyframes.
    `<aside style={{ animation: open ? "none 200ms ease" : "200ms ease" }} />`,
    // Every animation in the arbitrary list loops.
    `<aside className="data-[state=open]:animate-[spin_1s_infinite,ping_2s_infinite]" />`,
    // Transitions: they start from where the element is.
    `<div className="transition-transform duration-500 data-[state=closed]:translate-y-full" />`,
    `<div style={{ transition: "translate 500ms", translate: open ? "0" : "0 100%" }} />`,
    // Keyframes that only play on mount, not on a state change.
    `<div className="animate-in fade-in" />`,
    `<div className="animate-[slide-up_300ms_ease-out]" />`,
    `<div style={{ animation: "slide-up 300ms" }} />`,
    // Looping animations and animate-none.
    `<div className={loading ? "animate-spin" : ""} />`,
    `<div className="data-[state=open]:animate-pulse data-[state=closed]:animate-none" />`,
    `<div style={{ animation: active ? "spin 1s linear infinite" : "none" }} />`,
    `<div style={{ animationName: open ? "glow" : undefined, animationIterationCount: "infinite" }} />`,
    // Other variants and conditions that aren't an open / closed state.
    `<div className="hover:animate-bounce-once motion-safe:animate-in" />`,
    `<div className={open ? "translate-y-0" : "translate-y-full"} />`,
    // The condition picks between two animations in the test, not in a branch.
    `<div className={cn("animate-in fade-in", size === "lg" ? "p-4" : "p-2")} />`,
    // Conditions that aren't an open / closed state: the animation still only plays on mount.
    `<div className={reducedMotion ? "" : "animate-in fade-in"} />`,
    `<div className={isMobile ? "animate-slide-up" : "animate-fade-in"} />`,
    `<div className={cn({ "animate-in": true })} />`,
    `<div style={{ animation: prefersReduced ? "none" : "fade 200ms" }} />`,
    `<div className={cn(showToast && "animate-in", formState.isSubmitting && "animate-out", isVisible && "animate-in")} />`,
    `<div className={cn(closeOnEscape && "animate-in", canExpand ? "animate-in" : "animate-out")} />`,
    `<div className={cn(canOpen && "animate-in", shouldOpen ? "animate-in" : "", onOpen && "animate-in")} />`,
    // Modifiers and loops from tailwindcss-animated / tw-animate-css.
    `<div className="data-[state=open]:animate-duration-300 data-[state=open]:animate-delay-100 data-[state=open]:animate-once" />`,
    `<div className="data-[state=open]:animate-in repeat-infinite" />`,
    `<div className={open ? "animate-wiggle animate-infinite" : ""} />`,
    `<div className={cn(open && "animate-pulse-ring", "repeat-infinite")} />`,
    // A later animationName turns it off.
    `<aside style={open ? { animation: "drawer-in 300ms", animationName: "none" } : {}} />`,
    `<div className={cn(defaultOpen ? "animate-in" : "", openDelay > 0 && "animate-in", openOnHover && "animate-in", ticket.closedAt && "animate-in")} />`,
    // Native open state: a mount animation.
    `<details className="open:animate-in open:fade-in" />`,
    // `??` is a fallback, not a condition.
    `<div className={openClass ?? "animate-in"} />`,
    `<div style={{ animation: openAnimation ?? "fade 200ms" }} />`,
    // data-state values that aren't open / closed.
    `<TabsContent className="data-[state=active]:animate-in data-[state=active]:fade-in" />`,
    `<div style={{ animation: open ? "shimmer 2s" : "pulse 1s", animationIterationCount: "infinite" }} />`,
    // Arbitrary looping animation.
    `<div className="data-[state=open]:animate-[spin_1s_linear_infinite]" />`,
    // StyleX conditions that aren't states.
    stylex + `const s = stylex.create({ root: { animationName: { default: fadeIn, "@media (prefers-reduced-motion: reduce)": "none" } } });`,
  ],
  invalid: [
    {
      // A shared string, checked where it's used: under `open` here, unconditionally there.
      code: `const enter = "animate-in";\n<><aside className={enter} /><aside className={open && enter} /></>`,
      errors: [{ messageId: "preferTransition", data: { found: "animate-in", trigger: "`open`" }, line: 2, column: 55 }],
    },
    {
      // A loop modifier in the other branch doesn't make the opening animation loop.
      code: `<aside className={open ? "animate-in" : "animate-glow repeat-infinite"} />`,
      errors: [{ messageId: "preferTransition", data: { found: "animate-in", trigger: "`open`" } }],
    },
    {
      // One finite animation in an arbitrary list is enough.
      code: `<aside className="data-[state=open]:animate-[drawer-in_300ms,shimmer_2s_infinite]" />`,
      errors: [{ messageId: "preferTransition" }],
    },
    {
      // shadcn / tw-animate-css on a Radix sheet.
      code: `<SheetContent className="data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:slide-out-to-bottom" />`,
      errors: [
        { messageId: "preferTransition", data: { found: "data-[state=open]:animate-in", trigger: "`data-[state=open]`" } },
        { messageId: "preferTransition", data: { found: "data-[state=closed]:animate-out", trigger: "`data-[state=closed]`" } },
      ],
    },
    {
      // Accordion keyframes, Base UI boolean data attributes, aria-expanded on a group.
      code: `<div className="data-open:animate-accordion-down data-closed:animate-accordion-up group-aria-expanded:animate-[spin-once_200ms]" />`,
      errors: [
        { messageId: "preferTransition", data: { found: "data-open:animate-accordion-down", trigger: "`data-open`" } },
        { messageId: "preferTransition", data: { found: "data-closed:animate-accordion-up", trigger: "`data-closed`" } },
        { messageId: "preferTransition", data: { found: "group-aria-expanded:animate-[spin-once_200ms]", trigger: "`group-aria-expanded`" } },
      ],
    },
    {
      // Picked by a ternary.
      code: `<aside className={open ? "animate-drawer-in" : "animate-drawer-out"} />`,
      errors: [
        { messageId: "preferTransition", data: { found: "animate-drawer-in", trigger: "`open`" } },
        { messageId: "preferTransition", data: { found: "animate-drawer-out", trigger: "`open`" } },
      ],
    },
    {
      // cn() with && and with an object.
      code: `<aside className={cn("fixed inset-y-0", isOpen && "animate-slide-in", { "animate-slide-out": !isOpen })} />`,
      errors: [
        { messageId: "preferTransition", data: { found: "animate-slide-in", trigger: "`isOpen`" } },
        { messageId: "preferTransition", data: { found: "animate-slide-out", trigger: "`!isOpen`" } },
      ],
    },
    {
      // State conditions with other names.
      code: `<div className={cn(isExpanded && "animate-accordion-down", sheetOpen ? "animate-in" : "animate-out", state === "closed" && "animate-out")} />`,
      errors: [
        { messageId: "preferTransition", data: { found: "animate-accordion-down", trigger: "`isExpanded`" } },
        { messageId: "preferTransition", data: { found: "animate-in", trigger: "`sheetOpen`" } },
        { messageId: "preferTransition", data: { found: "animate-out", trigger: "`sheetOpen`" } },
        { messageId: "preferTransition", data: { found: "animate-out", trigger: '`state === "closed"`' } },
      ],
    },
    {
      // Tooltip states, and a name that only contains "infinite".
      code: `<TooltipContent className="data-[state=delayed-open]:animate-in data-[state=open]:animate-[infinite-slide_200ms]" />`,
      errors: [{ messageId: "preferTransition" }, { messageId: "preferTransition" }],
    },
    {
      // StyleX conditional value under a state key.
      code:
        stylex +
        `const s = stylex.create({ drawer: { ":where([data-state=open]) &": { animationName: { default: slideIn, "@media (prefers-reduced-motion: reduce)": "none" } } } });`,
      errors: [{ messageId: "preferTransition", data: { found: "animationName: slideIn", trigger: "`[data-state=open]`" } }],
    },
    {
      // A loop modifier under another variant doesn't make the open / closed animations loop.
      code: `<div className="data-[state=open]:animate-in data-[state=closed]:animate-out hover:animate-infinite" />`,
      errors: [{ messageId: "preferTransition" }, { messageId: "preferTransition" }],
    },
    {
      // One report per style object: the last animation property sets the names.
      code: `<aside style={open ? { animation: "drawer-in 300ms", animationName: "drawer-in" } : {}} />`,
      errors: [{ messageId: "preferTransition", data: { found: 'animationName: "drawer-in"', trigger: "`open`" } }],
    },
    {
      // A reduced-motion guard around the state condition.
      code: `<aside style={{ animation: reducedMotion ? "none" : open ? "in 300ms" : "out 300ms" }} />`,
      errors: [
        {
          messageId: "preferTransition",
          data: { found: 'animation: reducedMotion ? "none" : open ? "in 300ms" : "out 300ms"', trigger: "`open`" },
        },
      ],
    },
    {
      // The shorthand resets an iteration count declared before it.
      code: `<aside style={{ animationIterationCount: "infinite", animation: open ? "in 300ms" : "out 300ms" }} />`,
      errors: [{ messageId: "preferTransition" }],
    },
    {
      // Through a variable.
      code: `const drawer = open ? "animate-in slide-in-from-right" : "animate-out slide-out-to-right";\n<aside className={drawer} />`,
      errors: [{ messageId: "preferTransition" }, { messageId: "preferTransition" }],
    },
    {
      // Inline style picked by state.
      code: `<aside style={{ animation: open ? "drawer-in 500ms" : "drawer-out 500ms" }} />`,
      errors: [{ messageId: "preferTransition", data: { found: 'animation: open ? "drawer-in 500ms" : "drawer-out 500ms"', trigger: "`open`" } }],
    },
    {
      // Style object picked by state.
      code: `<aside style={open ? { animationName: "drawer-in" } : { animationName: "drawer-out" }} />`,
      errors: [
        { messageId: "preferTransition", data: { found: 'animationName: "drawer-in"', trigger: "`open`" } },
        { messageId: "preferTransition", data: { found: 'animationName: "drawer-out"', trigger: "`open`" } },
      ],
    },
    {
      // StyleX conditional value on a state selector.
      code:
        stylex +
        `const s = stylex.create({ drawer: { animationName: { default: null, ":where([data-state=\\"closed\\"])": slideOut } } });`,
      errors: [{ messageId: "preferTransition", data: { found: "animationName: slideOut", trigger: '`[data-state="closed"]`' } }],
    },
    {
      // StyleX state key around the declaration.
      code: stylex + `const s = stylex.create({ panel: { ":where([aria-expanded=true]) &": { animation: "expand 200ms" } } });`,
      errors: [{ messageId: "preferTransition", data: { found: 'animation: "expand 200ms"', trigger: "`[aria-expanded=true]`" } }],
    },
  ],
});

ruleTester.run("prefer-transition (ignore)", rule, {
  valid: [{ code: `<div className="data-[state=open]:animate-in" />`, filename: "src/marketing/hero.tsx", options: [{ ignore: ["src/marketing/**"] }] }],
  invalid: [],
});

import rule from "../src/rules/origin-aware-scale.ts";
import { ruleTester } from "./rule-tester.ts";

const radix = `import { DropdownMenu, Popover, Dialog } from "radix-ui";\n`;
const base = `import { Popover } from "@base-ui-components/react/popover";\n`;
const stylex = `import * as stylex from "@stylexjs/stylex";\n`;
const ORIGIN = "--radix-dropdown-menu-content-transform-origin";

ruleTester.run("origin-aware-scale", rule, {
  valid: [
    // --- False positives this rule must avoid ---
    // Icon swap with scale inside an icon button.
    `<button className="transition-transform active:scale-95"><motion.svg animate={{ scale: copied ? 1 : 0.5 }} /></button>`,
    `<IconButton><motion.span initial={{ scale: 0 }} animate={{ scale: 1 }}><Check /></motion.span></IconButton>`,
    // Scaling icon inside a menu item, and a child inside the overlay (not the overlay itself).
    radix + `<DropdownMenu.Content className="origin-(${ORIGIN})"><DropdownMenu.Item><motion.svg animate={{ scale: 1.2 }} /></DropdownMenu.Item></DropdownMenu.Content>`,
    radix + `<Popover.Content><motion.div initial={{ scale: 0.9 }} animate={{ scale: 1 }} /></Popover.Content>`,
    // Hover scale on a card.
    `<div className="transition-transform hover:scale-105" />`,
    // Centered dialog: center origin is right.
    radix + `<Dialog.Content className="data-[state=open]:animate-in data-[state=open]:zoom-in-95" />`,
    // Overlay without scale.
    radix + `<DropdownMenu.Content className="data-[state=open]:animate-in data-[state=open]:fade-in-0" />`,
    // Static scale without any transition isn't an animation.
    radix + `<Popover.Content className="scale-100" />`,

    // --- Origin set ---
    radix + `<DropdownMenu.Content className="origin-(${ORIGIN}) data-[state=open]:zoom-in-95" />`,
    base + `<Popover.Popup className="origin-[var(--transform-origin)] transition-transform data-[starting-style]:scale-90" />`,
    radix +
      `<DropdownMenu.Content asChild className="origin-(${ORIGIN})"><motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} /></DropdownMenu.Content>`,
    base + `<Popover.Popup render={<motion.div initial={{ scale: 0.9 }} animate={{ scale: 1 }} style={{ transformOrigin: "var(--transform-origin)" }} />} />`,
    `<ul role="listbox" className="origin-top data-[state=open]:zoom-in-95" />`,
    stylex +
      `const s = stylex.create({ menu: { transformOrigin: "var(--transform-origin)", transform: { default: "scale(1)", ":where([data-starting-style])": "scale(.9)" } } });\n<div role="menu" {...stylex.props(s.menu)} />`,
    // Static origin is fine unless a variable is required.
    radix + `<Popover.Content className="origin-top-left data-[state=open]:zoom-in-95" />`,
  ],
  invalid: [
    {
      code: radix + `<DropdownMenu.Content className="data-[state=open]:animate-in data-[state=open]:zoom-in-95" />`,
      errors: [
        {
          messageId: "missingOrigin",
          data: { element: "DropdownMenu.Content", hint: `\`var(${ORIGIN})\` (\`origin-(${ORIGIN})\`)` },
          suggestions: [
            {
              messageId: "addOrigin",
              data: { className: `origin-(${ORIGIN})` },
              output: radix + `<DropdownMenu.Content className="data-[state=open]:animate-in data-[state=open]:zoom-in-95 origin-(${ORIGIN})" />`,
            },
          ],
        },
      ],
    },
    {
      // Base UI: transition with data-[starting-style].
      code: base + `<Popover.Popup className="transition-[transform,opacity] data-[starting-style]:scale-90" />`,
      errors: [
        {
          messageId: "missingOrigin",
          suggestions: [
            {
              messageId: "addOrigin",
              data: { className: "origin-(--transform-origin)" },
              output: base + `<Popover.Popup className="transition-[transform,opacity] data-[starting-style]:scale-90 origin-(--transform-origin)" />`,
            },
          ],
        },
      ],
    },
    {
      // asChild + motion: reported on the motion element.
      code:
        radix +
        `<DropdownMenu.Content asChild><motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} /></DropdownMenu.Content>`,
      errors: [{ messageId: "missingOrigin", suggestions: [] }],
    },
    {
      // render prop + variants.
      code:
        base +
        `const variants = { hidden: { scale: 0.9 }, visible: { scale: 1 } };\n<Popover.Popup render={<motion.div variants={variants} initial="hidden" animate="visible" />} />`,
      errors: [{ messageId: "missingOrigin" }],
    },
    {
      // Positioned by data-side variants, local component.
      code: `<div className="data-[side=bottom]:slide-in-from-top-2 data-[state=open]:zoom-in-95" />`,
      errors: [{ messageId: "missingOrigin", suggestions: [] }],
    },
    {
      // Inline style transition.
      code: `<div role="menu" style={{ transition: "transform 150ms", transform: open ? "scale(1)" : "scale(.95)" }} />`,
      errors: [{ messageId: "missingOrigin" }],
    },
    {
      // StyleX conditional transform.
      code:
        stylex +
        `const s = stylex.create({ menu: { transform: { default: "scale(1)", ":where([data-starting-style])": "scale(.9)" } } });\n<div role="menu" {...stylex.props(s.menu)} />`,
      errors: [{ messageId: "missingOrigin" }],
    },
    {
      // StyleX keyframes.
      code:
        stylex +
        `const zoom = stylex.keyframes({ from: { transform: "scale(.95)" }, to: { transform: "scale(1)" } });\nconst s = stylex.create({ tip: { animationName: zoom } });\n<div role="tooltip" {...stylex.props(s.tip)} />`,
      errors: [{ messageId: "missingOrigin" }],
    },
    {
      // Static origin with requireVariable.
      code: radix + `<Popover.Content className="origin-top-left data-[state=open]:zoom-in-95" />`,
      options: [{ requireVariable: true }],
      errors: [{ messageId: "missingOrigin" }],
    },
    {
      // Custom design-system overlay.
      code: `<Dropdown.Sheet className="data-[open]:scale-100 data-[closed]:scale-95" />`,
      options: [{ overlays: ["Dropdown.Sheet"] }],
      errors: [{ messageId: "missingOrigin" }],
    },
  ],
});

import rule from "../src/rules/animated-icon-swap.ts";
import { ruleTester } from "./rule-tester.ts";

const lucide = `import { Check, Copy } from "lucide-react";\n`;

ruleTester.run("animated-icon-swap", rule, {
  valid: [
    // Wrapped in the design-system swap component.
    lucide + `<Button><IconSwap>{copied ? <Check /> : <Copy />}</IconSwap></Button>`,
    // Inside a motion element.
    lucide + `<motion.span layout>{copied ? <Check /> : <Copy />}</motion.span>`,
    // AnimatePresence with keyed children.
    lucide + `<AnimatePresence mode="wait">{copied ? <Check key="check" /> : <Copy key="copy" />}</AnimatePresence>`,
    // Not icons.
    `<div>{open ? <Panel /> : <Placeholder />}</div>`,
    // Only one side is an icon.
    lucide + `<div>{loading ? <Spinner /> : <Copy />}</div>`,
    // Icon ternary passed as a prop is ignored by default.
    lucide + `<Button icon={copied ? <Check /> : <Copy />} />`,
    // Not rendered directly.
    lucide + `const icon = copied ? <Check /> : <Copy />;`,
    // Custom wrapper.
    {
      code: lucide + `<Swap>{copied ? <Check /> : <Copy />}</Swap>`,
      options: [{ animatedWrappers: ["Swap"] }],
    },
  ],
  invalid: [
    {
      code: lucide + `<Button>{copied ? <Check /> : <Copy />}</Button>`,
      errors: [{ messageId: "notAnimated", data: { a: "Check", b: "Copy", wrappers: "`<AnimatePresence>` or `<IconSwap>`" } }],
    },
    {
      // Detected by name, without an import.
      code: `<>{open ? <ChevronUpIcon /> : <ChevronDownIcon />}</>`,
      errors: [{ messageId: "notAnimated" }],
    },
    {
      code: `import * as Icons from "@/icons";\n<button>{(muted) ? (<Icons.VolumeOff />) : (<Icons.Volume />)}</button>`,
      errors: [{ messageId: "notAnimated", data: { a: "Icons.VolumeOff", b: "Icons.Volume", wrappers: "`<AnimatePresence>` or `<IconSwap>`" } }],
    },
    {
      code: lucide + `<AnimatePresence>{copied ? <Check /> : <Copy key="copy" />}</AnimatePresence>`,
      errors: [{ messageId: "missingKey" }],
    },
    {
      code: lucide + `<Button icon={copied ? <Check /> : <Copy />} />`,
      options: [{ checkAttributes: true }],
      errors: [{ messageId: "notAnimated" }],
    },
  ],
});

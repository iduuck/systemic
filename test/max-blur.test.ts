import rule from "../src/suggestions/max-blur.ts";
import { ruleTester } from "./rule-tester.ts";

const stylex = `import * as stylex from "@stylexjs/stylex";\n`;

ruleTester.run("max-blur", rule, {
  valid: [
    `<div className="blur-lg backdrop-blur-md" />`,
    `<div className="blur-[20px] backdrop-blur-(--glass-blur)" />`,
    `<div className="[backdrop-filter:blur(12px)_saturate(1.8)]" />`,
    `<div style={{ filter: "blur(4px)", backdropFilter: "saturate(2)" }} />`,
    `<motion.div animate={{ filter: ["blur(8px)", "blur(0px)"] }} />`,
    `<div style={{ filter: \`blur(\${radius}px)\` }} />`,
    { code: `<div className="backdrop-blur-xl" />`, options: [{ limits: { backdrop: 24 } }] },
  ],
  invalid: [
    {
      code: `<div className="fixed inset-0 backdrop-blur-2xl" />`,
      errors: [
        {
          messageId: "tooHigh",
          data: { found: "backdrop-blur-2xl", px: "40px", label: "backdrop blur", limit: "20" },
          suggestions: [{ messageId: "replace", data: { replacement: "backdrop-blur-lg" }, output: `<div className="fixed inset-0 backdrop-blur-lg" />` }],
        },
      ],
    },
    {
      code: `<div className={cn("blur-[48px]", open && "md:hover:blur-3xl")} />`,
      errors: [
        { messageId: "tooHigh", data: { found: "blur-[48px]", px: "48px", label: "blur", limit: "20" }, suggestions: [{ messageId: "replace", data: { replacement: "blur-lg" }, output: `<div className={cn("blur-lg", open && "md:hover:blur-3xl")} />` }] },
        { messageId: "tooHigh", data: { found: "md:hover:blur-3xl", px: "64px", label: "blur", limit: "20" }, suggestions: [{ messageId: "replace", data: { replacement: "md:hover:blur-lg" }, output: `<div className={cn("blur-[48px]", open && "md:hover:blur-lg")} />` }] },
      ],
    },
    { code: `<div className="[backdrop-filter:blur(40px)_saturate(1.8)]" />`, errors: [{ messageId: "tooHigh", data: { found: "[backdrop-filter:blur(40px)_saturate(1.8)]", px: "40px", label: "backdrop blur", limit: "20" } }] },
    {
      code: `<div style={{ backdropFilter: "blur(30px) saturate(1.8)", WebkitBackdropFilter: "blur(30px) saturate(1.8)" }} />`,
      errors: [
        { messageId: "tooHigh", suggestions: [{ messageId: "replace", data: { replacement: `backdropFilter: "blur(20px) saturate(1.8)"` }, output: `<div style={{ backdropFilter: "blur(20px) saturate(1.8)", WebkitBackdropFilter: "blur(30px) saturate(1.8)" }} />` }] },
        { messageId: "tooHigh" },
      ],
    },
    // Motion keyframes and a custom scale.
    { code: `<motion.div initial={{ filter: "blur(2rem)" }} animate={{ filter: "blur(0px)" }} />`, errors: [{ messageId: "tooHigh", data: { found: `filter: "blur(2rem)"`, px: "32px", label: "blur", limit: "20" } }] },
    {
      code: `<div className="backdrop-blur-glass" />`,
      options: [{ blurs: { glass: 28, frost: 18 } }],
      errors: [{ messageId: "tooHigh", suggestions: [{ messageId: "replace", data: { replacement: "backdrop-blur-frost" }, output: `<div className="backdrop-blur-frost" />` }] }],
    },
    {
      code: stylex + `const styles = stylex.create({ glass: { backdropFilter: { default: "blur(12px)", ":hover": "blur(32px)" } } });`,
      errors: [{ messageId: "tooHigh", data: { found: `backdropFilter: "blur(32px)"`, px: "32px", label: "backdrop blur", limit: "20" } }],
    },
  ],
});

import rule from "../src/suggestions/prefer-dvh.ts";
import { ruleTester } from "./rule-tester.ts";

ruleTester.run("prefer-dvh", rule, {
  valid: [`<main className="h-dvh" />`, `<main className="min-h-svh w-screen" />`, `<main className="h-screen-safe" />`],
  invalid: [
    {
      code: `<main className="flex min-h-screen" />`,
      errors: [
        {
          messageId: "preferDvh",
          data: { found: "min-h-screen", replacement: "min-h-dvh" },
          suggestions: [
            {
              messageId: "replace",
              data: { replacement: "min-h-dvh" },
              output: `<main className="flex min-h-dvh" />`,
            },
          ],
        },
      ],
    },
    {
      code: `<main className={cn("md:h-screen!")} />`,
      errors: [
        {
          messageId: "preferDvh",
          suggestions: [
            { messageId: "replace", data: { replacement: "md:h-dvh!" }, output: `<main className={cn("md:h-dvh!")} />` },
          ],
        },
      ],
    },
  ],
});

const stylex = `import * as stylex from "@stylexjs/stylex";\n`;

ruleTester.run("prefer-dvh (styles)", rule, {
  valid: [
    `<main style={{ height: "100dvh" }} />`,
    `<main style={{ width: "100vw", lineHeight: "100vh" }} />`,
    // Not a style object.
    `const config = { height: "100vh" };`,
    stylex + `const s = stylex.create({ root: { minHeight: "100svh" } });`,
  ],
  invalid: [
    {
      code: `<main style={{ height: "100vh" }} />`,
      errors: [
        {
          messageId: "preferDvh",
          data: { found: "100vh", replacement: "100dvh" },
          suggestions: [{ messageId: "replace", data: { replacement: "100dvh" }, output: `<main style={{ height: "100dvh" }} />` }],
        },
      ],
    },
    {
      code: stylex + `const s = stylex.create({ root: { minHeight: { default: "calc(100vh - 4rem)", "@media (min-width: 768px)": "100vh" } } });`,
      errors: [
        {
          messageId: "preferDvh",
          data: { found: "calc(100vh - 4rem)", replacement: "calc(100dvh - 4rem)" },
          suggestions: [
            {
              messageId: "replace",
              data: { replacement: "calc(100dvh - 4rem)" },
              output: stylex + `const s = stylex.create({ root: { minHeight: { default: "calc(100dvh - 4rem)", "@media (min-width: 768px)": "100vh" } } });`,
            },
          ],
        },
        { messageId: "preferDvh" },
      ],
    },
    {
      code: `<main style={{ "max-height": "100vh" }} />`,
      errors: [{ messageId: "preferDvh" }],
    },
  ],
});

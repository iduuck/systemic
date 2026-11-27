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

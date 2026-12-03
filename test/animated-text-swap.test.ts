import rule from "../src/suggestions/animated-text-swap.ts";
import { ruleTester } from "./rule-tester.ts";

ruleTester.run("animated-text-swap", rule, {
  valid: [
    // Morphed by Torph.
    `<Button><TextMorph>{copied ? "Copied" : "Copy"}</TextMorph></Button>`,
    // Nested deeper inside the wrapper.
    `<TextMorph as="span"><>{copied ? "Copied" : "Copy"}</></TextMorph>`,
    // Custom wrapper.
    { code: `<Morph>{copied ? "Copied" : "Copy"}</Morph>`, options: [{ animatedWrappers: ["Morph"] }] },
    // Same text on both sides, or an empty side (show / hide, not a swap).
    `<span>{a ? "Copy" : "Copy"}</span>`,
    `<span>{a ? "Copy" : ""}</span>`,
    // Dynamic text is not a fixed label.
    `<span>{a ? name : "Anonymous"}</span>`,
    // Not rendered as children.
    `<button aria-label={copied ? "Copied" : "Copy"} />`,
    `const label = copied ? "Copied" : "Copy";`,
    // A single DOM write is rendering, not a swap.
    `el.textContent = "Hello";`,
    // A ternary written once on load.
    `for (const kbd of shortcuts) kbd.textContent = isMac ? "⌘K" : "Ctrl K";`,
    // Two writes in unrelated functions.
    `function a() { el.textContent = "A"; }\nfunction b() { el.textContent = "B"; }`,
    // DOM checks off.
    { code: `span.textContent = "Copied";\nsetTimeout(() => { span.textContent = "Copy"; });`, options: [{ checkDom: false }] },
  ],
  invalid: [
    {
      code: `<Button>{copied ? "Copied" : "Copy"}</Button>`,
      errors: [{ messageId: "jsx", data: { a: "Copy", b: "Copied", wrappers: "Torph (`<TextMorph>` from `torph/react`)" } }],
    },
    {
      code: "<>{(saving) ? `Saving…` : (\"Save\")}</>",
      errors: [{ messageId: "jsx", data: { a: "Save", b: "Saving…", wrappers: "Torph (`<TextMorph>` from `torph/react`)" } }],
    },
    {
      // Set, then reset in a nested callback: reported once.
      code: `function done(span) {\n  span.textContent = "Copied";\n  setTimeout(() => { span.textContent = original; }, 1500);\n}`,
      errors: [{ messageId: "dom", data: { target: "span", property: "textContent" }, line: 2 }],
    },
    {
      code: `button.addEventListener("click", () => { button.innerText = copied ? "Copied" : "Copy"; });`,
      errors: [{ messageId: "dom", data: { target: "button", property: "innerText" } }],
    },
  ],
});

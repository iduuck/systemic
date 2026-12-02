import rule from "../src/rules/dropdown-scroll-padding.ts";
import { ruleTester } from "./rule-tester.ts";

const stylex = `import * as stylex from "@stylexjs/stylex";\n`;

ruleTester.run("dropdown-scroll-padding", rule, {
  valid: [
    `<Select.Content className="max-h-64 overflow-y-auto p-1 scroll-py-1" />`,
    `<Select.Content className="max-h-64 overflow-y-auto py-1 scroll-p-1" />`,
    // Doesn't scroll, or has no block padding.
    `<Select.Content className="p-1" />`,
    `<Select.Content className="overflow-y-auto px-2" />`,
    `<Select.Content className="overflow-y-auto p-0" />`,
    // Not a dropdown.
    `<div className="max-h-64 overflow-y-auto p-4" />`,
    `<Dialog.Content className="overflow-y-auto p-6" />`,
    `<Dialog.Content><div className="overflow-y-auto p-6" /></Dialog.Content>`,
    // Styles.
    `<Combobox.List style={{ overflowY: "auto", paddingBlock: 4, scrollPaddingBlock: 4 }} />`,
    stylex + `const styles = stylex.create({ list: { overflowY: "auto", padding: 4, scrollPaddingBlock: 4 } });\n<Select.Viewport {...stylex.props(styles.list)} />`,
  ],
  invalid: [
    {
      code: `<Select.Content className="max-h-64 overflow-y-auto p-1" />`,
      output: `<Select.Content className="max-h-64 overflow-y-auto p-1 scroll-py-1" />`,
      errors: [{ messageId: "missing", data: { name: "Select.Content", padding: "p-1", replacement: "scroll-py-1" } }],
    },
    {
      code: `<DropdownMenu.Content className="overflow-auto pt-1 md:pb-2" />`,
      output: `<DropdownMenu.Content className="overflow-auto pt-1 md:pb-2 scroll-pt-1 md:scroll-pb-2" />`,
      errors: [{ messageId: "missing", data: { name: "DropdownMenu.Content", padding: "pt-1 md:pb-2", replacement: "scroll-pt-1 md:scroll-pb-2" } }],
    },
    // By role, cmdk list and enclosing component.
    { code: `<ul role="listbox" className="overflow-y-auto py-1" />`, output: `<ul role="listbox" className="overflow-y-auto py-1 scroll-py-1" />`, errors: 1 },
    { code: `<CommandList className="overflow-y-auto p-1" />`, output: `<CommandList className="overflow-y-auto p-1 scroll-py-1" />`, errors: 1 },
    {
      code: `function SelectContent() { return <div className={cn("overflow-y-auto p-1", open && "block")} />; }`,
      errors: [{ messageId: "missing", data: { name: "div", padding: "p-1", replacement: "scroll-py-1" } }],
    },
    {
      code: `<Popover.Content><div className="max-h-60 overflow-y-auto p-1" /></Popover.Content>`,
      output: `<Popover.Content><div className="max-h-60 overflow-y-auto p-1 scroll-py-1" /></Popover.Content>`,
      errors: 1,
    },
    { code: `<PeoplePicker className="overflow-y-auto p-1" />`, options: [{ components: ["PeoplePicker"] }], output: `<PeoplePicker className="overflow-y-auto p-1 scroll-py-1" />`, errors: 1 },
    // Styles: reported without fix.
    {
      code: `<Combobox.List style={{ overflowY: "auto", padding: "4px 8px" }} />`,
      errors: [{ messageId: "missing", data: { name: "Combobox.List", padding: 'padding: "4px 8px"', replacement: 'scrollPaddingBlock: "4px"' } }],
    },
    {
      code: stylex + `const styles = stylex.create({ list: { overflowY: "auto", paddingBlock: 4 } });\n<Select.Viewport {...stylex.props(styles.list)} />`,
      errors: [{ messageId: "missing", data: { name: "Select.Viewport", padding: "paddingBlock: 4", replacement: "scrollPaddingBlock: 4" } }],
    },
  ],
});

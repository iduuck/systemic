import path from "node:path";
import rule from "../src/rules/no-conditional-overlay.ts";
import { ruleTester } from "./rule-tester.ts";

const filename = path.join(import.meta.dirname, "fixtures/src/app/page.tsx");
const radix = `import { Dialog, Popover, DropdownMenu } from "radix-ui";\n`;

ruleTester.run("no-conditional-overlay", rule, {
  valid: [
    // Controlled through `open`.
    radix + `<Dialog.Root open={open} onOpenChange={setOpen}><Dialog.Content /></Dialog.Root>`,
    `<ConfirmDialog open={confirming} onOpenChange={setConfirming} />`,
    // Feature gating: the overlay brings its own trigger.
    radix + `{canEdit && <DropdownMenu.Root><DropdownMenu.Trigger>Edit</DropdownMenu.Trigger><DropdownMenu.Content /></DropdownMenu.Root>}`,
    `{isAdmin ? <Popover><PopoverTrigger /><PopoverContent /></Popover> : null}`,
    // Picking an overlay per breakpoint.
    `{isMobile ? <Drawer open={open} /> : <Dialog open={open} />}`,
    // Not overlays.
    `{open && <Panel />}`,
    `{open && <SideMenu />}`,
    `{error && <Alert />}`,
    // Not rendered.
    `const dialog = open && getDialog();`,
    // Early returns that aren't about open state.
    `function Edit({ user }) { if (!user) return null; return <EditDialog open={open} user={user} />; }`,
    // Early return in a component that doesn't render an overlay.
    `function Row({ open }) { if (!open) return null; return <div />; }`,
  ],
  invalid: [
    {
      code: `function Page() { return <>{open && <ConfirmDialog onConfirm={remove} />}</>; }`,
      errors: [
        {
          messageId: "conditional",
          data: { name: "ConfirmDialog" },
          suggestions: [
            {
              messageId: "useOpen",
              data: { condition: "open" },
              output: `function Page() { return <><ConfirmDialog open={open} onConfirm={remove} /></>; }`,
            },
          ],
        },
      ],
    },
    {
      code: radix + `<div>{showDialog && (<Dialog.Root defaultOpen><Dialog.Content /></Dialog.Root>)}</div>`,
      errors: [{ messageId: "conditional", data: { name: "Dialog.Root" } }],
    },
    {
      // Only the content is conditional: its exit animation is lost too.
      code: radix + `<Dialog.Root open={open}>{open && <Dialog.Content />}</Dialog.Root>`,
      errors: [{ messageId: "conditional", data: { name: "Dialog.Content" }, suggestions: [] }],
    },
    {
      code: `<>{selected ? <EditUserSheet user={selected} /> : null}</>`,
      errors: [{ messageId: "conditional", data: { name: "EditUserSheet" } }],
    },
    {
      code: `<>{a && b && <><Modal /></>}</>`,
      errors: [{ messageId: "conditional", data: { name: "Modal" }, suggestions: [] }],
    },
    {
      code: `const Wrapper = () => isOpen && <AlertDialog />;`,
      errors: [{ messageId: "conditional" }],
    },
    {
      // Early return guarded by the open state.
      code: `function Confirm({ open, onOpenChange }) {\n  if (!open) return null;\n  return <Dialog open={open} onOpenChange={onOpenChange} />;\n}`,
      errors: [{ messageId: "earlyReturn", data: { name: "Dialog" }, line: 2 }],
    },
    {
      code: `const Details = ({ isVisible }) => {\n  if (!isVisible) { return null; }\n  return <Sheet />;\n};`,
      errors: [{ messageId: "earlyReturn", data: { name: "Sheet" } }],
    },
    {
      // Annotated design-system component.
      filename,
      code: `import { Confirm } from "@/design-system";\n<>{deleting && <Confirm />}</>`,
      errors: [{ messageId: "conditional", data: { name: "Confirm" } }],
    },
    {
      code: `<>{open && <Lightbox />}</>`,
      options: [{ overlays: ["Lightbox"] }],
      errors: 1,
    },
  ],
});

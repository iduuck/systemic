import { describe, expect, it } from "vitest";
import rule from "../src/rules/animation-duration.ts";
import { categoryOfName, durationsOf, tailwindDuration } from "../src/utils/durations.ts";
import { ruleTester } from "./rule-tester.ts";

const stylex = `import * as stylex from "@stylexjs/stylex";\n`;

describe("durations", () => {
  it("reads durations, not delays, and skips loops", () => {
    expect(durationsOf("transition", "opacity 150ms ease 50ms, transform .4s")).toEqual([
      { ms: 150, raw: "150ms" },
      { ms: 400, raw: ".4s" },
    ]);
    expect(durationsOf("animation", "spin 1s linear infinite")).toEqual([]);
    // Commas inside functions don't split the shorthand.
    expect(durationsOf("animation", "pulse calc(1200ms * var(--speed, 1)) ease-in-out infinite")).toEqual([]);
    expect(durationsOf("transition", "transform calc(400ms * var(--speed, 1)) var(--ease, ease) 100ms").map((d) => d.ms)).toEqual([400]);
    expect(durationsOf("transitionDuration", "150ms, 200ms").map((d) => d.ms)).toEqual([150, 200]);
    expect(durationsOf("transition", "opacity var(--duration-fast)")).toEqual([]);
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
    // Looping animations, tokens and delays.
    `<div className="animate-spin duration-1000" />`,
    `<div className="duration-(--duration-slow) delay-700" />`,
    `<div style={{ transition: "opacity 200ms ease 600ms" }} />`,
    `<div style={{ animation: "pulse 2s infinite" }} />`,
    // Modal by its component, variable or role.
    `function DialogContent() { return <div className="duration-500" />; }`,
    `const sheetVariants = cva("transition duration-500");`,
    `<div role="dialog" style={{ transitionDuration: "450ms" }} />`,
    // Motion.
    `<motion.div animate={{ opacity: 1 }} transition={{ duration: 0.2 }} />`,
    `<motion.div animate={{ rotate: 360 }} transition={{ duration: 2, repeat: Infinity }} />`,
    `<Dialog.Popup render={<motion.div transition={{ duration: 0.45 }} />} />`,
    // Overlay content keeps its category through render props and children.
    `<Tooltip.Popup render={<div className="duration-200" />} />`,
    `<Tooltip><TooltipContent><span className="duration-200" /></TooltipContent></Tooltip>`,
    `<Tooltip content={<span className="duration-200" />}><button /></Tooltip>`,
    `<DropdownMenuContent><DropdownMenuSub><DropdownMenuSubTrigger className="duration-250" /></DropdownMenuSub></DropdownMenuContent>`,
    // Triggers and the roots around them are ordinary UI, not the overlay.
    `<Tooltip><TooltipTrigger render={<button><span className="transition-colors duration-300">1 kW</span></button>} /></Tooltip>`,
    `<Tooltip.Root><Tooltip.Trigger className="duration-300" /></Tooltip.Root>`,
    `<Tooltip title="Save"><button className="duration-300" /></Tooltip>`,
    `<Tooltip title="Save" children={<button className="duration-300" />} />`,
    `<Mui.Tooltip title="Save"><button className="duration-300" /></Mui.Tooltip>`,
    `<Tooltip title="Actions"><MenuButton className="duration-300" /></Tooltip>`,
    `<MuiTooltip title="Save"><button className="duration-300" /></MuiTooltip>`,
    `<TooltipProvider><Tooltip><TooltipTrigger className="duration-300" /></Tooltip></TooltipProvider>`,
    `<TooltipProvider><Popover><PopoverTrigger className="duration-300" /></Popover></TooltipProvider>`,
    `<TooltipProvider><TooltipAnchor className="duration-300" /><Tooltip /></TooltipProvider>`,
    `<PopoverProvider><PopoverDisclosure className="duration-300" /></PopoverProvider>`,
    `import * as Ariakit from "@ariakit/react";\n<Ariakit.TooltipProvider><Ariakit.TooltipAnchor className="duration-300" /></Ariakit.TooltipProvider>`,
    `<Command.Root><Popover><PopoverTrigger className="duration-250" /></Popover></Command.Root>`,
    `<Menu.Root><Menu.Trigger render={<button className="duration-300" />} /></Menu.Root>`,
    `<Popover><PopoverTrigger><span className="duration-300" /></PopoverTrigger></Popover>`,
    `<Select.Root><Select.Trigger style={{ transition: "color 300ms" }} /></Select.Root>`,
    `function TooltipTrigger() { return <button className="duration-300" />; }`,
    `<Menu><MenuButton className="duration-300" /><MenuItems className="duration-250" /></Menu>`,
    `<DropdownMenu><DropdownMenuTrigger className="duration-300" /></DropdownMenu>`,
    `const selectTriggerVariants = cva("transition-colors duration-300");`,
    // A trigger inside a dialog gets the dialog's limit.
    `<Dialog open><div><Menu><MenuButton className="duration-400" /></Menu></div></Dialog>`,
    `<Dialog.Root open><Menu.Root><Menu.Trigger className="duration-400" /></Menu.Root></Dialog.Root>`,
    `<Select.Root><Select.Control><Select.Trigger className="duration-300" /></Select.Control></Select.Root>`,
    `<NavigationMenuItem><NavigationMenuTrigger className="duration-300" /></NavigationMenuItem>`,
    `<Menubar><MenubarMenu><MenubarTrigger className="duration-300" /></MenubarMenu></Menubar>`,
    `<PopoverGroup><Popover><PopoverButton className="duration-300" /></Popover></PopoverGroup>`,
    `<Popover.Group><Popover><Popover.Button className="duration-300" /></Popover></Popover.Group>`,
    `<DropdownMenu><Popover><PopoverTrigger asChild><DropdownMenuTrigger asChild><Button className="duration-300" /></DropdownMenuTrigger></PopoverTrigger></Popover></DropdownMenu>`,
    `<DropdownMenuContent><Popover><PopoverTrigger className="duration-250" /></Popover></DropdownMenuContent>`,
    `<Dialog.Root open><AlertDialog.Root><AlertDialog.Trigger className="duration-400" /></AlertDialog.Root></Dialog.Root>`,
    `<Dialog open><SettingsMenu><MenuTrigger className="duration-400" /></SettingsMenu></Dialog>`,
    { code: `<DialogContent><Select classNames={{ trigger: "duration-400" }} /></DialogContent>`, options: [{ attributes: ["className", "classNames"] }] },
    { code: `<Select classNames={{ trigger: "duration-300" }} />`, options: [{ attributes: ["className", "classNames"] }] },
    // Trigger slots and components named after the overlay around the trigger.
    `const select = tv({ slots: { trigger: "transition-colors duration-300" } });`,
    `const tooltipStyles = stylex.create({ trigger: { transitionDuration: "300ms" } });`,
    `const tooltipStyles = stylex.create({ triggerStyles: { transitionDuration: "300ms" } });`,
    `function UserMenu() { return <DropdownMenu><DropdownMenuTrigger className="transition duration-300" /></DropdownMenu>; }`,
    `<DialogContent><Tooltip><TooltipTrigger className="duration-500" /></Tooltip></DialogContent>`,
    `function UserMenu() { return <DropdownMenuTrigger className="transition duration-300" />; }`,
    `<Select.Trigger><Select.Icon className="transition-transform duration-300" /></Select.Trigger>`,
    `<SheetTrigger asChild><Button><Menu className="transition-transform duration-300" /></Button></SheetTrigger>`,
    `<SheetTrigger asChild><Button><MenuIcon className="transition-transform duration-300" /></Button></SheetTrigger>`,
    `<DialogTrigger><Button /><DialogContent className="duration-500" /></DialogTrigger>`,
    `<Tooltip><TooltipTrigger asChild><DropdownMenuTrigger asChild><Button className="duration-300" /></DropdownMenuTrigger></TooltipTrigger></Tooltip>`,
    `<Select.Trigger><Select.Icon asChild><ChevronDownIcon className="transition-transform duration-300" /></Select.Icon></Select.Trigger>`,
    { code: `<Dialog open><Accordion classNames={{ trigger: "duration-400" }} /></Dialog>`, options: [{ attributes: ["className", "classNames"] }] },
    `<Dialog.Root open><div className="duration-400" /></Dialog.Root>`,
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
    // Triggers: the button's limit, not the overlay's.
    {
      code: `<Tooltip><TooltipTrigger render={<button><span className="transition-colors duration-1000">1 kW</span></button>} /></Tooltip>`,
      errors: [{ messageId: "tooLong", data: { found: "duration-1000", ms: "1000ms", label: "UI animations", limit: "300" } }],
    },
    {
      code: `<Popover.Root><Popover.Trigger className="duration-300 active:scale-95" /></Popover.Root>`,
      errors: [{ messageId: "tooLong", data: { found: "duration-300", ms: "300ms", label: "Press feedback", limit: "160" } }],
    },
    {
      code: `<Tooltip.Root><Tooltip.Trigger /><Tooltip.Portal><Tooltip.Positioner><Tooltip.Popup className="duration-300" /></Tooltip.Positioner></Tooltip.Portal></Tooltip.Root>`,
      errors: [{ messageId: "tooLong", data: { found: "duration-300", ms: "300ms", label: "Tooltips", limit: "200" } }],
    },
    // Mapped with `components`: no trigger/root split.
    {
      code: `<Tooltip><div className="duration-250" /></Tooltip>`,
      options: [{ components: { Tooltip: "tooltip" } }],
      errors: [{ messageId: "tooLong", data: { found: "duration-250", ms: "250ms", label: "Tooltips", limit: "200" } }],
    },
    {
      code: `<Tooltip.Root><Tooltip.Trigger className="duration-250" /></Tooltip.Root>`,
      options: [{ components: { Tooltip: "tooltip" } }],
      errors: [{ messageId: "tooLong", data: { found: "duration-250", ms: "250ms", label: "Tooltips", limit: "200" } }],
    },
    // Ariakit: a bare `Tooltip`'s own classes are the popup's (its children count as a trigger, as in MUI).
    {
      code: `<TooltipProvider><TooltipAnchor /><Tooltip className="duration-300" /></TooltipProvider>`,
      errors: [{ messageId: "tooLong", data: { found: "duration-300", ms: "300ms", label: "Tooltips", limit: "200" } }],
    },
    {
      code: `<Tooltip render={<motion.div transition={{ duration: 0.3 }} />} />`,
      errors: [{ messageId: "tooLong", data: { found: "duration: 0.3", ms: "300ms", label: "Tooltips", limit: "200" } }],
    },
    {
      code: `import { TooltipTrigger as RACTooltipTrigger, Tooltip } from "react-aria-components";\nexport function TooltipTrigger({ children }) { return <RACTooltipTrigger>{children}<Tooltip className="duration-300" /></RACTooltipTrigger>; }`,
      errors: [{ messageId: "tooLong", data: { found: "duration-300", ms: "300ms", label: "Tooltips", limit: "200" } }],
    },
    {
      code: `<Dialog><Tooltip><DialogTrigger asChild><TooltipTrigger asChild><Button className="duration-400" /></TooltipTrigger></DialogTrigger></Tooltip></Dialog>`,
      errors: [{ messageId: "tooLong", data: { found: "duration-400", ms: "400ms", label: "UI animations", limit: "300" } }],
    },
    {
      code: `<TooltipTrigger><Button /><Tooltip className="duration-250" /></TooltipTrigger>`,
      options: [{ components: { Tooltip: "tooltip" } }],
      errors: [{ messageId: "tooLong", data: { found: "duration-250", ms: "250ms", label: "Tooltips", limit: "200" } }],
    },
    {
      code: `<Command.Root><div className="duration-300" /></Command.Root>`,
      errors: [{ messageId: "tooLong", data: { found: "duration-300", ms: "300ms", label: "Dropdowns, selects and menus", limit: "250" } }],
    },
    {
      code: `function SubMenuTrigger() { return <button className="duration-300" />; }`,
      errors: [{ messageId: "tooLong", data: { found: "duration-300", ms: "300ms", label: "Dropdowns, selects and menus", limit: "250" } }],
    },
    {
      code: `function PopoverContent() { return <Menu><MenuButton className="duration-300" /></Menu>; }`,
      errors: [{ messageId: "tooLong", data: { found: "duration-300", ms: "300ms", label: "Dropdowns, selects and menus", limit: "250" } }],
    },
    {
      code: `<Command.Root><Tooltip><TooltipTrigger className="duration-300" /></Tooltip></Command.Root>`,
      errors: [{ messageId: "tooLong", data: { found: "duration-300", ms: "300ms", label: "Dropdowns, selects and menus", limit: "250" } }],
    },
    {
      code: `function TooltipTrigger() { return <Tooltip title={<span className="duration-250" />}><button /></Tooltip>; }`,
      errors: [{ messageId: "tooLong", data: { found: "duration-250", ms: "250ms", label: "Tooltips", limit: "200" } }],
    },
    {
      code: `<Tooltip><TooltipTrigger className="duration-250" /></Tooltip>`,
      options: [{ components: { Tooltip: "tooltip" } }],
      errors: [{ messageId: "tooLong", data: { found: "duration-250", ms: "250ms", label: "Tooltips", limit: "200" } }],
    },
    {
      code: `<Dialog open><DialogProvider><DialogDisclosure className="duration-600" /></DialogProvider></Dialog>`,
      errors: [{ messageId: "tooLong", data: { found: "duration-600", ms: "600ms", label: "Modals, drawers and sheets", limit: "500" } }],
    },
    {
      code: `import { Hovercard } from "@ariakit/react";\n<Hovercard><p className="duration-250" /></Hovercard>`,
      errors: [{ messageId: "tooLong", data: { found: "duration-250", ms: "250ms", label: "Tooltips", limit: "200" } }],
    },
    {
      code: `function MenuTrigger() { return <><button /><Menu open><li className="duration-300" /></Menu></>; }`,
      errors: [{ messageId: "tooLong", data: { found: "duration-300", ms: "300ms", label: "Dropdowns, selects and menus", limit: "250" } }],
    },
    {
      code: `import { Dialog, DialogDisclosure } from "@ariakit/react";\n<Dialog open><DialogDisclosure store={inner} className="duration-600" /></Dialog>`,
      errors: [{ messageId: "tooLong", data: { found: "duration-600", ms: "600ms", label: "Modals, drawers and sheets", limit: "500" } }],
    },
    {
      code: `import * as Ariakit from "@ariakit/react";\n<Ariakit.Dialog open><Ariakit.DialogDisclosure store={inner} className="duration-600" /></Ariakit.Dialog>`,
      errors: [{ messageId: "tooLong", data: { found: "duration-600", ms: "600ms", label: "Modals, drawers and sheets", limit: "500" } }],
    },
    {
      code: `<Popover content={<PopoverTrigger className="duration-300" />} />`,
      errors: [{ messageId: "tooLong", data: { found: "duration-300", ms: "300ms", label: "Dropdowns, selects and menus", limit: "250" } }],
    },
    {
      code: `<DropdownMenuItem asChild><PopoverTrigger className="duration-300" /></DropdownMenuItem>`,
      errors: [{ messageId: "tooLong", data: { found: "duration-300", ms: "300ms", label: "Dropdowns, selects and menus", limit: "250" } }],
    },
    {
      code: `<DialogFooter><SheetTrigger className="duration-600" /></DialogFooter>`,
      errors: [{ messageId: "tooLong", data: { found: "duration-600", ms: "600ms", label: "Modals, drawers and sheets", limit: "500" } }],
    },
    {
      code: `function DeleteItem() { return <Dialog><DialogTrigger asChild><DropdownMenuItem className="duration-300" /></DialogTrigger></Dialog>; }`,
      errors: [{ messageId: "tooLong", data: { found: "duration-300", ms: "300ms", label: "Dropdowns, selects and menus", limit: "250" } }],
    },
    {
      code: `<DropdownMenuGroup><PopoverTrigger className="duration-300" /></DropdownMenuGroup>`,
      errors: [{ messageId: "tooLong", data: { found: "duration-300", ms: "300ms", label: "Dropdowns, selects and menus", limit: "250" } }],
    },
    {
      code: `function FilterPopoverBody() { return <Menu><MenuButton className="duration-300" /></Menu>; }`,
      errors: [{ messageId: "tooLong", data: { found: "duration-300", ms: "300ms", label: "Dropdowns, selects and menus", limit: "250" } }],
    },
    {
      code: `function FilterPopoverBody() { return <Select classNames={{ trigger: "duration-300" }} />; }`,
      options: [{ attributes: ["className", "classNames"] }],
      errors: [{ messageId: "tooLong", data: { found: "duration-300", ms: "300ms", label: "Dropdowns, selects and menus", limit: "250" } }],
    },
    // Overlay content inside something named `…Trigger` stays the overlay.
    {
      code: `function TooltipTrigger() { return <Tooltip><TooltipContent className="duration-300" /></Tooltip>; }`,
      errors: [{ messageId: "tooLong", data: { found: "duration-300", ms: "300ms", label: "Tooltips", limit: "200" } }],
    },
    // A bare menu without a trigger is the overlay (MUI's `Menu`).
    {
      code: `<Menu><li className="duration-300" /></Menu>`,
      errors: [{ messageId: "tooLong", data: { found: "duration-300", ms: "300ms", label: "Dropdowns, selects and menus", limit: "250" } }],
    },
    // React Aria Components: the trigger wraps the overlay, and a bare `Tooltip` is the overlay.
    {
      code: `import { Tooltip, TooltipTrigger } from "react-aria-components";\n<TooltipTrigger><Button /><Tooltip><div className="duration-250" /></Tooltip></TooltipTrigger>`,
      errors: [{ messageId: "tooLong", data: { found: "duration-250", ms: "250ms", label: "Tooltips", limit: "200" } }],
    },
    {
      code: `<Menu.Root><Menu.Portal><Menu.Positioner><Menu.Popup render={<motion.div transition={{ duration: 0.3 }} />} /></Menu.Positioner></Menu.Portal></Menu.Root>`,
      errors: [{ messageId: "tooLong", data: { found: "duration: 0.3", ms: "300ms", label: "Dropdowns, selects and menus", limit: "250" } }],
    },
  ],
});

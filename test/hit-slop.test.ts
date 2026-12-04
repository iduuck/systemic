import rule from "../src/rules/hit-slop.ts";
import { ruleTester } from "./rule-tester.ts";

const stylex = `import * as stylex from "@stylexjs/stylex";\n`;

ruleTester.run("hit-slop", rule, {
  valid: [
    // Big enough, or no known size (inline links, text buttons).
    `<button className="size-6" />`,
    `<button className="h-9 px-3" />`,
    `<a href="/terms" className="underline">Terms</a>`,
    // Hit slop: 16 + 2 × 4 = 24.
    `<button className="relative size-4 after:absolute after:-inset-1" />`,
    `<button className="relative size-3 before:absolute before:-inset-1.5" />`,
    `<Slider.Thumb className="absolute size-3 after:absolute after:-inset-x-2 after:-inset-y-2" />`,
    `<button className="relative size-4 after:absolute after:inset-[-4px]" />`,
    // Not interactive, or hidden.
    `<div className="size-3 rounded-full" />`,
    `<span className="size-2" aria-hidden="true" onClick={noop} />`,
    `<input type="hidden" className="size-0" />`,
    // StyleX pseudo-element.
    stylex + `const styles = stylex.create({ knob: { position: "relative", width: 12, height: 12, "::after": { content: "''", position: "absolute", inset: -6 } } });\n<button {...stylex.props(styles.knob)} />`,
    { code: `<button className="size-5" />`, options: [{ minSize: 20 }] },
    // Custom hit area utilities: 16 + 2 × 4 = 24, 12 + 2 × 8 = 28.
    { code: `<button className="size-4 touch-hitbox" />`, options: [{ hitAreaClasses: { "touch-hitbox": 4 } }] },
    { code: `<IconButton className={cn("size-3", "touch-hitbox")} />`, options: [{ hitAreaClasses: { "touch-hitbox": 8 } }] },
    // A hit area class takes the pseudo-element the other classes leave free, whatever the class order.
    { code: `<button className="size-4 touch-hitbox after:inset-0" />`, options: [{ hitAreaClasses: { "touch-hitbox": 4 } }] },
    { code: `<button className="size-4 after:inset-0 touch-hitbox" />`, options: [{ hitAreaClasses: { "touch-hitbox": 4 } }] },
    // A repeated class applies once: the second `touch-hitbox` doesn't replace the larger `after` area.
    { code: `<button className="size-4 touch-hitbox touch-hitbox after:absolute after:-inset-2" />`, options: [{ hitAreaClasses: { "touch-hitbox": 2 } }] },
    { code: `<Swatch className="size-6"><Swatch.Control className="size-4" /></Swatch>`, options: [{ components: ["Swatch"] }] },
    // Parts of a control: the root catches the pointer, not its indicator or thumb.
    `<RadioPrimitive.Root className="relative size-4 after:absolute after:-inset-1"><span className="size-4"><RadioPrimitive.Indicator className="size-2" /></span></RadioPrimitive.Root>`,
    `<CheckboxPrimitive.Indicator className="size-3" />`,
    `<Switch.Root className="relative h-5 w-8 after:absolute after:-inset-y-0.5"><Switch.Thumb className="size-4" /></Switch.Root>`,
    `<CheckboxIndicator className="size-2" />`,
    `<Checkbox.Root className="relative size-4 after:absolute after:-inset-1"><Checkbox.Control className="size-4" /></Checkbox.Root>`,
    `<Switch className="relative h-5 w-8 after:absolute after:-inset-y-0.5"><SwitchThumb className="size-4" /></Switch>`,
    `<Switch.Root onClick={track} className="relative h-5 w-8 after:absolute after:-inset-y-0.5"><Switch.Thumb className="size-4" /></Switch.Root>`,
    `<Switch.Root asChild><button className="relative h-5 w-8 after:absolute after:-inset-y-0.5"><Switch.Thumb className="size-4" /></button></Switch.Root>`,
    `<Switch.Root asChild><Switch.Control className="relative h-5 w-8 after:absolute after:-inset-y-0.5"><Switch.Thumb className="size-4" /></Switch.Control></Switch.Root>`,
    // A thumb given its element through `render` or `asChild` stays decorative inside its root.
    `<Switch.Root className="relative h-5 w-8 after:absolute after:-inset-y-0.5"><Switch.Thumb render={<span className="size-4" />} /></Switch.Root>`,
    `<Switch.Root className="relative h-5 w-8 after:absolute after:-inset-y-0.5"><Switch.Thumb asChild><span className="size-4" /></Switch.Thumb></Switch.Root>`,
    `<Switch.Root render={(props) => <button {...props} className="relative h-5 w-8 after:absolute after:-inset-y-0.5"><Switch.Thumb className="size-4" /></button>} />`,
    `<Switch.Root className="relative h-5 w-8 after:absolute after:-inset-y-0.5" thumb={<Switch.Thumb className="size-4" />} />`,
  ],
  invalid: [
    {
      code: `<button className="size-4" />`,
      errors: [
        {
          messageId: "missing",
          data: { name: "button", size: "16×16px", min: "24", replacement: "relative after:absolute after:-inset-1" },
          suggestions: [
            { messageId: "add", data: { replacement: "relative after:absolute after:-inset-1" }, output: `<button className="size-4 relative after:absolute after:-inset-1" />` },
          ],
        },
      ],
    },
    // A switch whose `after:` is its knob, inside the track: not a hit area, so `before:` gets one.
    {
      code: `<button role="switch" className="relative h-4 w-7 after:absolute after:top-0.5 after:right-0.5 after:size-3" />`,
      errors: [
        {
          messageId: "missing",
          data: { name: "button", size: "28×16px", min: "24", replacement: "before:absolute before:-inset-1" },
          suggestions: [
            {
              messageId: "add",
              data: { replacement: "before:absolute before:-inset-1" },
              output: `<button role="switch" className="relative h-4 w-7 after:absolute after:top-0.5 after:right-0.5 after:size-3 before:absolute before:-inset-1" />`,
            },
          ],
        },
      ],
    },
    // A 12px color picker knob, positioned already; `after:` is taken, so `before:`.
    {
      code: `<div role="slider" className="absolute size-3 rounded-full after:rounded-full" />`,
      errors: [
        {
          messageId: "missing",
          data: { name: "div", size: "12×12px", min: "24", replacement: "before:absolute before:-inset-1.5" },
          suggestions: [{ messageId: "add", data: { replacement: "before:absolute before:-inset-1.5" }, output: `<div role="slider" className="absolute size-3 rounded-full after:rounded-full before:absolute before:-inset-1.5" />` }],
        },
      ],
    },
    // Components, handlers, one known side.
    { code: `<Dialog.Close className="h-4 w-4" />`, errors: [{ messageId: "missing" }] },
    // Only the root of a small radio, not the indicator inside it.
    {
      code: `<RadioPrimitive.Root className="size-4"><RadioPrimitive.Indicator className="size-2" /></RadioPrimitive.Root>`,
      errors: [{ messageId: "missing", data: { name: "RadioPrimitive.Root", size: "16×16px", min: "24", replacement: "relative after:absolute after:-inset-1" } }],
    },
    // Buttons inside a clickable row are hit targets of their own.
    { code: `<div onClick={open}><button className="size-4" /></div>`, errors: [{ messageId: "missing", data: { name: "button", size: "16×16px", min: "24", replacement: "relative after:absolute after:-inset-1" } }] },
    // Items of a group, and what `asChild` or `render` puts in a trigger, are the clicked elements.
    { code: `<RadioGroup.Root><RadioGroup.Item className="size-4" /></RadioGroup.Root>`, errors: [{ messageId: "missing" }] },
    { code: `<RadioCards.Root><RadioCards.Item className="size-4" /></RadioCards.Root>`, errors: [{ messageId: "missing" }] },
    { code: `<ButtonRow><IconButton className="size-4" /></ButtonRow>`, errors: [{ messageId: "missing" }] },
    { code: `<Checkbox.Group><Checkbox.Root className="size-4" /></Checkbox.Group>`, errors: [{ messageId: "missing" }] },
    { code: `<div role="tab"><CloseButton className="size-4" /></div>`, errors: [{ messageId: "missing" }] },
    { code: `<ToggleGroup><ToggleGroup.Toggle className="size-4" /></ToggleGroup>`, errors: [{ messageId: "missing" }] },
    { code: `<RadioGroup.Root><RadioGroup.ItemControl className="size-4" /></RadioGroup.Root>`, errors: [{ messageId: "missing" }] },
    { code: `<SplitButton.Root><SplitButton.Trigger className="size-4" /></SplitButton.Root>`, errors: [{ messageId: "missing" }] },
    { code: `<Tooltip.Trigger asChild><IconButton className="size-4" /></Tooltip.Trigger>`, errors: [{ messageId: "missing" }] },
    { code: `<Popover.Trigger render={<IconButton className="size-4" />} />`, errors: [{ messageId: "missing" }] },
    { code: `<Popover.Trigger render={(props) => <span {...props} className="size-4" />} />`, errors: [{ messageId: "missing" }] },
    { code: `<Popover.Trigger render={function (props) { return <span {...props} className="size-4" />; }} />`, errors: [{ messageId: "missing" }] },
    // What `asChild` or `render` puts in a control's root takes the root's props: it is the hit target, even when named like a part.
    { code: `<Switch.Root asChild><Switch.Thumb className="size-4" /></Switch.Root>`, errors: [{ messageId: "missing", data: { name: "Switch.Thumb", size: "16×16px", min: "24", replacement: "relative after:absolute after:-inset-1" } }] },
    { code: `<Switch.Root render={<Switch.Thumb className="size-4" />} />`, errors: [{ messageId: "missing" }] },
    // A slider's thumb is dragged on its own: it is a hit target even inside a configured slider.
    { code: `<Slider><Slider.Thumb className="size-4" /></Slider>`, options: [{ components: ["Slider"] }], errors: [{ messageId: "missing" }] },
    { code: `<ColorSlider><ColorSliderThumb className="size-4" /></ColorSlider>`, options: [{ components: ["ColorSlider"] }], errors: [{ messageId: "missing" }] },
    { code: `<SliderPrimitive.Root><SliderPrimitive.Thumb className="size-4" /></SliderPrimitive.Root>`, options: [{ components: ["SliderPrimitive.Root"] }], errors: [{ messageId: "missing" }] },
    { code: `<ColorArea><ColorArea.Thumb className="size-4" /></ColorArea>`, options: [{ components: ["ColorArea"] }], errors: [{ messageId: "missing" }] },
    { code: `<Scrubber><Scrubber.Thumb className="size-4" /></Scrubber>`, options: [{ components: ["Scrubber"] }], errors: [{ messageId: "missing" }] },
    { code: `<Switch.Root><Tooltip.Root icon={<Switch.Thumb className="size-4" />} /></Switch.Root>`, errors: [{ messageId: "missing" }] },
    { code: `<Checkbox.Root asChild><Checkbox.Indicator className="size-4" /></Checkbox.Root>`, errors: [{ messageId: "missing" }] },
    { code: `<Checkbox.Root render={<Checkbox.Indicator className="size-4" />} />`, errors: [{ messageId: "missing" }] },
    { code: `<li onClick={open}><IconButton className="size-4" /></li>`, errors: [{ messageId: "missing", data: { name: "IconButton", size: "16×16px", min: "24", replacement: "relative after:absolute after:-inset-1" } }] },
    { code: `<IconButton className={cn("size-5", active && "text-blue-500")} />`, errors: [{ messageId: "missing" }] },
    { code: `<span onClick={toggle} className="h-3" />`, errors: [{ messageId: "missing", data: { name: "span", size: "12px tall", min: "24", replacement: "relative after:absolute after:-inset-1.5" } }] },
    { code: `<Swatch className="size-4" />`, options: [{ components: ["Swatch"] }], errors: [{ messageId: "missing" }] },
    // Not enough slop.
    {
      code: `<button className="relative size-3 after:absolute after:-inset-1" />`,
      errors: [{ messageId: "tooSmall", data: { name: "button", size: "12×12px", area: "20×20px", min: "24", replacement: "after:-inset-1.5" } }],
    },
    // Slop without a positioned element.
    {
      code: `<button className="size-4 after:absolute after:-inset-1" />`,
      errors: [
        {
          messageId: "notPositioned",
          suggestions: [{ messageId: "add", data: { replacement: "relative" }, output: `<button className="size-4 after:absolute after:-inset-1 relative" />` }],
        },
      ],
    },
    // Styles.
    { code: `<button style={{ width: 16, height: 16 }} />`, errors: [{ messageId: "missing", data: { name: "button", size: "16×16px", min: "24", replacement: "relative after:absolute after:-inset-1" } }] },
    {
      code: stylex + `const styles = stylex.create({ knob: { width: 12, height: 12 } });\n<button {...stylex.props(styles.knob)} />`,
      errors: [{ messageId: "missing", data: { name: "button", size: "12×12px", min: "24", replacement: `"::after": { content: "''", position: "absolute", inset: -6 }` } }],
    },
    // `pointer-events-none` on the pseudo-element: it can't catch clicks.
    { code: `<button className="relative size-4 after:absolute after:-inset-2 after:pointer-events-none" />`, errors: [{ messageId: "missing" }] },
    {
      code: stylex + `const styles = stylex.create({ knob: { position: "relative", width: 12, height: 12, "::after": { content: "''", position: "absolute", inset: -6, pointerEvents: "none" } } });\n<button {...stylex.props(styles.knob)} />`,
      errors: [{ messageId: "missing" }],
    },
    // A later `static` undoes the position a hit area class gives.
    {
      code: `<button className="size-3 touch-hitbox static" />`,
      options: [{ hitAreaClasses: { "touch-hitbox": 6 } }],
      errors: [{ messageId: "notPositioned" }],
    },
    // Both pseudo-elements taken: the hit area class replaces `::after`, without its old width.
    {
      code: `<button className="relative size-3 touch-hitbox after:w-[40px] after:h-[40px] before:inset-0" />`,
      options: [{ hitAreaClasses: { "touch-hitbox": 2 } }],
      errors: [{ messageId: "tooSmall", data: { name: "button", size: "12×12px", area: "16×16px", min: "24", replacement: "after:-inset-1.5" } }],
    },
    // A later `after:static` takes the pseudo-element out of the hit area.
    { code: `<button className="relative size-4 after:absolute after:-inset-2 after:static" />`, errors: [{ messageId: "missing" }] },
    // Custom hit area utilities: unknown, too small, or behind a variant.
    { code: `<button className="size-4 touch-hitbox" />`, errors: [{ messageId: "missing" }] },
    {
      code: `<button className="size-3 touch-hitbox" />`,
      options: [{ hitAreaClasses: { "touch-hitbox": 4 } }],
      errors: [{ messageId: "tooSmall", data: { name: "button", size: "12×12px", area: "20×20px", min: "24", replacement: "after:-inset-1.5" } }],
    },
    {
      code: `<button className="size-4 md:touch-hitbox" />`,
      options: [{ hitAreaClasses: { "touch-hitbox": 4 } }],
      errors: [{ messageId: "missing", data: { name: "button", size: "16×16px", min: "24", replacement: "relative after:absolute after:-inset-1" } }],
    },
  ],
});

import path from "node:path";
import componentOverrides from "../src/rules/component-overrides.ts";
import originAwareScale from "../src/rules/origin-aware-scale.ts";
import tabularNums from "../src/rules/tabular-nums.ts";
import { ruleTester } from "./rule-tester.ts";

/** Element rules reading CSS modules, imported stylesheets and `settings.systemic.stylesheets`. */
const filename = path.join(import.meta.dirname, "fixtures/src/app/page.tsx");
const radix = `import { DropdownMenu, Tooltip } from "radix-ui";\n`;
const menu = `import styles from "./menu.module.css";\n`;
const popover = `import popover from "./popover.module.scss";\n`;
const globals = { systemic: { stylesheets: ["src/styles/*.css"] } };

ruleTester.run("origin-aware-scale (stylesheets)", originAwareScale, {
  valid: [
    { filename, code: radix + menu + `<DropdownMenu.Content className={styles.contentWithOrigin} />` },
    // Origin from the CSS module, scale from Tailwind.
    { filename, code: radix + menu + `<DropdownMenu.Content className={cn(styles.contentWithOrigin, "data-[state=open]:zoom-in-95")} />` },
    // Scaling icon in a button: not an overlay.
    { filename, code: menu + `<button><span className={styles.icon} /></button>` },
    // `@apply` with origin.
    { filename, code: radix + `import "./legacy-menu.css";\n<DropdownMenu.Content className="legacy-menu legacy-menu-origin" />` },
    // Global stylesheets are only read when configured.
    { filename, code: `<div role="menu" className="dropdown-panel" />` },
  ],
  invalid: [
    // CSS module: transition + scale in a state selector.
    { filename, code: radix + menu + `<DropdownMenu.Content className={styles.content} />`, errors: 1 },
    { filename, code: radix + menu + `<DropdownMenu.Content className={styles["content"]} />`, errors: 1 },
    // @keyframes with scale.
    { filename, code: radix + menu + `<Tooltip.Content className={styles.tooltip} />`, errors: 1 },
    // SCSS nesting; the overlay is detected from `[data-side]` in the stylesheet.
    { filename, code: popover + `<div className={popover.popup} />`, errors: 1 },
    // Side-effect import with `@apply`.
    { filename, code: radix + `import "./legacy-menu.css";\n<DropdownMenu.Content className="legacy-menu" />`, errors: 1 },
    // Configured global stylesheet, keyframes using the `scale` property.
    { filename, code: `<div role="menu" className="dropdown-panel" />`, settings: globals, errors: 1 },
  ],
});

ruleTester.run("tabular-nums (stylesheets)", tabularNums, {
  valid: [
    { filename, code: menu + `function V({ n }: { n: number }) { return <p className={styles.value}>{n}</p>; }` },
    { filename, code: `function V({ n }: { n: number }) { return <p className="stat-number">{n}</p>; }`, settings: globals },
  ],
  invalid: [
    { filename, code: menu + `function V({ n }: { n: number }) { return <p className={styles.spacing}>{n}</p>; }`, errors: 1 },
    { filename, code: `function V({ n }: { n: number }) { return <p className="stat-number">{n}</p>; }`, errors: 1 },
  ],
});

const ds = `import { Button } from "@/design-system";\n`;

ruleTester.run("component-overrides (stylesheets)", componentOverrides, {
  valid: [{ filename, code: ds + menu + `<Button className={styles.spacing} />` }],
  invalid: [
    {
      filename,
      code: ds + menu + `<Button className={styles.big} />`,
      errors: [
        { messageId: "classNotAllowed", data: { component: "Button", allowed: "`placement`", found: ".big { height }" } },
        { messageId: "classNotAllowed", data: { component: "Button", allowed: "`placement`", found: ".big { background }" } },
      ],
    },
    {
      filename,
      code: ds + menu + `<Button className={cn(styles.applied, "mt-4")} />`,
      errors: [{ messageId: "classNotAllowed", data: { component: "Button", allowed: "`placement`", found: ".applied { @apply rounded-full }" } }],
    },
  ],
});

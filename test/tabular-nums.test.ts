import path from "node:path";
import rule from "../src/rules/tabular-nums.ts";
import { ruleTester } from "./rule-tester.ts";

const filename = path.join(import.meta.dirname, "fixtures/src/app/page.tsx");
const types = `import type { Product, Money } from "@/lib/types";\nimport { percent, label } from "@/lib/types";\n`;

/** Wrap JSX in a component with the given parameter list. */
const component = (params: string, jsx: string, before = "") => `${types}${before}\nfunction View(${params}) {\n  return ${jsx};\n}`;

ruleTester.run("tabular-nums", rule, {
  valid: [
    // Already tabular: class, ancestor class, cn(), inline style, StyleX, font-feature-settings, opt-out.
    { filename, code: component("{ count }: { count: number }", `<p className="tabular-nums">{count}</p>`) },
    { filename, code: component("{ count }: { count: number }", `<div className="tabular-nums"><span>{count}</span></div>`) },
    { filename, code: component("{ count }: { count: number }", `<p className={cn("text-sm", "md:tabular-nums")}>{count}</p>`) },
    { filename, code: component("{ count }: { count: number }", `<p style={{ fontVariantNumeric: "tabular-nums" }}>{count}</p>`) },
    { filename, code: component("{ count }: { count: number }", `<p style={{ fontFeatureSettings: "'tnum'" }}>{count}</p>`) },
    { filename, code: component("{ count }: { count: number }", `<p className="normal-nums">{count}</p>`) },
    {
      filename,
      code: component(
        "{ count }: { count: number }",
        `<p {...stylex.props(s.value)}>{count}</p>`,
        `import * as stylex from "@stylexjs/stylex";\nconst s = stylex.create({ value: { fontVariantNumeric: "tabular-nums" } });`,
      ),
    },
    { filename, code: component("{ count }: { count: number }", `<Stat><span>{count}</span></Stat>`), options: [{ tabularComponents: ["Stat"] }] },
    // Not only a number.
    { filename, code: component("{ count }: { count: number }", `<p>{count} items</p>`) },
    { filename, code: component("{ count }: { count: number }", `<p>{count}<Icon /></p>`) },
    { filename, code: component("{ name }: { name: string }", `<p>{name}</p>`) },
    { filename, code: component("{ value }: { value: unknown }", `<p>{value}</p>`) },
    { filename, code: component("props", `<p>{props.count}</p>`) },
    { filename, code: component("{ product }: { product: Product }", `<p>{product.name}</p>`) },
    { filename, code: component("{ count }: { count: number }", `<p>{count > 0 && count}</p>`) },
    { filename, code: component("{ value }: { value: number }", `<p>{label(value)}</p>`) },
    // Components are not checked unless configured.
    { filename, code: component("{ count }: { count: number }", `<Text>{count}</Text>`) },
  ],
  invalid: [
    {
      filename,
      code: component("{ count }: { count: number }", `<p>{count}</p>`),
      errors: [
        {
          messageId: "missing",
          data: { element: "p", hint: "`tabular-nums`" },
          suggestions: [{ messageId: "addClass", output: component("{ count }: { count: number }", `<p className="tabular-nums">{count}</p>`) }],
        },
      ],
    },
    {
      // Existing class string and currency symbols around the number.
      filename,
      code: component("{ total }: { total: number }", `<span className="text-sm ">$ {total.toFixed(2)}</span>`),
      errors: [
        {
          messageId: "missing",
          suggestions: [
            { messageId: "addClass", output: component("{ total }: { total: number }", `<span className="text-sm tabular-nums">$ {total.toFixed(2)}</span>`) },
          ],
        },
      ],
    },
    {
      filename,
      code: component("{ total }: { total: number }", `<td style={{ color: "red" }}>{total}</td>`),
      errors: [
        {
          messageId: "missing",
          suggestions: [
            {
              messageId: "addStyle",
              output: component("{ total }: { total: number }", `<td style={{ fontVariantNumeric: "tabular-nums", color: "red" }}>{total}</td>`),
            },
          ],
        },
      ],
    },
    // Imported interface with `extends`, type alias and optional numeric union.
    { filename, code: component("{ product }: { product: Product }", `<p>{product.price}</p>`), errors: 1 },
    { filename, code: component("{ product }: { product: Product }", `<p>{product.rating}</p>`), errors: 1 },
    { filename, code: component("{ product }: { product: Product }", `<p>{product.stock ?? 0}</p>`), errors: 1 },
    { filename, code: component("{ product: { price } }: { product: Product }", `<p>{price}</p>`), errors: 1 },
    // Local interface + FC<Props>.
    {
      filename,
      code: `${types}interface Props { amount: Money }\nconst Price: FC<Props> = ({ amount }) => <b>{amount}</b>;`,
      errors: 1,
    },
    // .map over a typed array.
    {
      filename,
      code: component("{ products }: { products: Product[] }", `<ul>{products.map((product) => <li key={product.id}>{product.price}</li>)}</ul>`),
      errors: 1,
    },
    // useState, useMemo, arithmetic, .length, Intl.NumberFormat, Date getters, typed function return.
    {
      filename,
      code: component("", `<p>{count}</p>`, `const [count, setCount] = useState(0);`),
      errors: 1,
    },
    {
      filename,
      code: `${types}function View({ a, b }: { a: number; b: number }) {\n  const total = useMemo(() => a * b, [a, b]);\n  return <p>{total}</p>;\n}`,
      errors: 1,
    },
    { filename, code: component("{ items }: { items: string[] }", `<span>{items.length}</span>`), errors: 1 },
    { filename, code: component("{ a, b }: { a: string; b: string }", `<span>{a.length - b.length}</span>`), errors: 1 },
    {
      filename,
      code: component("{ value }: { value: number }", `<span>{fmt.format(value)}</span>`, `const fmt = new Intl.NumberFormat("de-DE");`),
      errors: 1,
    },
    { filename, code: component("{ date }: { date: Date }", `<time>{date.getHours()}:{date.getMinutes()}</time>`), errors: 1 },
    { filename, code: component("{ value }: { value: number }", `<span>{percent(value)}%</span>`), errors: 1 },
    { filename, code: component("{ value }: { value: number }", `<span>{formatCurrency(value)}</span>`), options: [{ numericFunctions: ["formatCurrency"] }], errors: 1 },
    { filename, code: component("{ count }: { count: number }", `<Text>{count}</Text>`), options: [{ components: ["Text"] }], errors: 1 },
    {
      // StyleX file: no class suggestion, hint mentions StyleX.
      filename,
      code: component("{ count }: { count: number }", `<p {...stylex.props(s.value)}>{count}</p>`, `import * as stylex from "@stylexjs/stylex";\nconst s = stylex.create({ value: { color: "red" } });`),
      errors: [{ messageId: "missing", data: { element: "p", hint: '`fontVariantNumeric: "tabular-nums"` to its StyleX styles' }, suggestions: [] }],
    },
  ],
});

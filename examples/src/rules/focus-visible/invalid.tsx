import * as stylex from "@stylexjs/stylex";

const styles = stylex.create({
  item: {
    // expect-next-line: systemic/focus-visible
    outline: { default: "none", ":focus": "2px solid blue" },
  },
});

export function Item() {
  return (
    <>
      {/* expect-next-line: systemic/focus-visible */}
      <button className="focus:ring-2">Tailwind</button>
      <button {...stylex.props(styles.item)}>StyleX</button>
    </>
  );
}

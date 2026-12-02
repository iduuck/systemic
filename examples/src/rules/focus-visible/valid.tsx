import * as stylex from "@stylexjs/stylex";

const styles = stylex.create({
  item: {
    outline: { default: "none", ":focus-visible": "2px solid blue" },
  },
});

export function Item() {
  return (
    <>
      <button className="focus-visible:ring-2">Tailwind</button>
      <button {...stylex.props(styles.item)}>StyleX</button>
    </>
  );
}

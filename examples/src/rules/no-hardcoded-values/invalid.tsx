import * as stylex from "@stylexjs/stylex";

const styles = stylex.create({
  card: {
    // expect-next-line: systemic/no-hardcoded-values
    padding: 12,
    // expect-next-line: systemic/no-hardcoded-values
    backgroundColor: "#fafafa",
  },
});

export function PlanCard() {
  return (
    <>
      {/* expect-next-line: systemic/no-hardcoded-values systemic/no-hardcoded-values */}
      <div className="rounded-xl p-[12px] bg-[#fff]">Pro</div>
      {/* expect-next-line: systemic/no-hardcoded-values */}
      <div style={{ marginTop: "13px" }} />
      <div {...stylex.props(styles.card)} />
      {/* expect-next-line: systemic/no-hardcoded-values */}
      <svg><circle fill="#ff0000" /></svg>
    </>
  );
}

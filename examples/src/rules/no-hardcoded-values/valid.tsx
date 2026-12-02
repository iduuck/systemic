import * as stylex from "@stylexjs/stylex";

export const tokens = stylex.defineVars({ gutter: "12px", surface: "#fafafa" });

const styles = stylex.create({
  card: { padding: tokens.gutter, backgroundColor: tokens.surface },
});

export function PlanCard() {
  return (
    <>
      <div className="rounded-xl p-3 bg-background">Pro</div>
      <div className="w-[calc(100%-var(--sidebar))] p-(--gutter)" style={{ marginTop: "var(--space-3)", width: "100%" }} />
      <div {...stylex.props(styles.card)} />
      <svg><circle fill="currentColor" /></svg>
    </>
  );
}

/**
 * Placement and width, but the height is fixed. No `tone="danger"`; use `<Alert>` for errors.
 * @systomic-allow className layout
 * @systomic-disallow className h-* min-h-* max-h-*
 * @systomic-disallow tone danger
 */
export function Banner(props: { className?: string; tone?: "neutral" | "info" | "danger"; children?: unknown }) {
  return <div role="status" className="h-12" {...props} />;
}

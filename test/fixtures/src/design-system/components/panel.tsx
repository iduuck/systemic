/**
 * @systomic-disallow className sizing
 * @systomic-disallow style sizing
 * @systomic-disallow size xl
 */
export function Panel(props: { className?: string; style?: object; size?: string }) {
  return <div {...props} />;
}

/**
 * @systomic-allow className layout
 * @systomic-disallow className h-* min-h-* max-h-*
 * @systomic-disallow tone *
 */
export function Strip(props: { className?: string; tone?: string }) {
  return <div {...props} />;
}

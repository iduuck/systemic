/**
 * Anything goes except sizing: the card sizes itself to its content.
 * @systomic-disallow className sizing
 * @systomic-disallow style sizing
 */
export function Card(props: { className?: string; style?: object; children?: unknown }) {
  return <div className="rounded-xl border p-4" {...props} />;
}

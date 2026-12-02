/**
 * @systemic-allow className placement
 * @systemic-allow style none
 */
export function Button(props: { className?: string; style?: object; children?: unknown }) {
  return <button className="rounded-md focus-visible:ring-2" {...props} />;
}

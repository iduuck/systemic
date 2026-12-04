/** A chart's hover readout, not an overlay. */
export function HoverCard({ value }: { value: number }) {
  return <div className="absolute">{value}</div>;
}

export function Counter({ count, name }: { count: number; name: string }) {
  return (
    <div>
      <span className="tabular-nums">{count}</span>
      <span style={{ fontVariantNumeric: "tabular-nums" }}>{count}</span>
      <span>{name}</span>
    </div>
  );
}

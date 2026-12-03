export function Counter({ count, price }: { count: number; price: number }) {
  const total = count * price;
  return (
    <div>
      {/* expect-next-line: systomic/tabular-nums */}
      <span>{count}</span>
      {/* expect-next-line: systomic/tabular-nums */}
      <span className="font-medium">{total.toFixed(2)}</span>
    </div>
  );
}

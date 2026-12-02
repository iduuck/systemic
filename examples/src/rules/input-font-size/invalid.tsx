export function Search() {
  return (
    <>
      {/* expect-next-line: systemic/input-font-size */}
      <input type="search" className="w-full text-sm" />
      {/* expect-next-line: systemic/input-font-size */}
      <textarea style={{ fontSize: 14 }} />
    </>
  );
}

export function Search() {
  return (
    <>
      {/* expect-next-line: systomic/input-font-size */}
      <input type="search" className="w-full text-sm" />
      {/* expect-next-line: systomic/input-font-size */}
      <textarea style={{ fontSize: 14 }} />
    </>
  );
}

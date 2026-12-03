export function Page() {
  return (
    <>
      {/* expect-next-line: systomic/prefer-dvh */}
      <main className="h-screen" />
      {/* expect-next-line: systomic/prefer-dvh */}
      <aside style={{ minHeight: "100vh" }} />
    </>
  );
}

export function Page() {
  return (
    <>
      {/* expect-next-line: systemic/prefer-dvh */}
      <main className="h-screen" />
      {/* expect-next-line: systemic/prefer-dvh */}
      <aside style={{ minHeight: "100vh" }} />
    </>
  );
}

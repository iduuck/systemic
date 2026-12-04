declare function cn(...classes: unknown[]): string;

export function Drawer({ open }: { open: boolean }) {
  return (
    <>
      {/* expect-next-line: systomic/prefer-transition systomic/prefer-transition */}
      <aside className="data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:slide-out-to-bottom" data-state={open ? "open" : "closed"} />
      {/* expect-next-line: systomic/prefer-transition */}
      <aside className={cn("fixed inset-x-0 bottom-0", open && "animate-drawer-in")} />
      {/* expect-next-line: systomic/prefer-transition */}
      <aside style={{ animation: open ? "drawer-in 500ms" : "drawer-out 500ms" }} />
    </>
  );
}

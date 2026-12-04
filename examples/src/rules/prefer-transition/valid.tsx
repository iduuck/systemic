export function Drawer({ open, loading }: { open: boolean; loading: boolean }) {
  return (
    <>
      {/* A transition starts from where the drawer is, so closing it halfway reverses it. */}
      <aside className="transition-transform duration-500 data-[state=closed]:translate-y-full" data-state={open ? "open" : "closed"} />
      <aside style={{ transition: "translate 500ms", translate: open ? "0" : "0 100%" }} />
      {/* Keyframes that only play on mount, and looping ones, are fine. */}
      <div className="animate-in fade-in" />
      <div className={loading ? "animate-spin" : undefined} />
    </>
  );
}

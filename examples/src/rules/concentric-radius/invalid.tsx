import { Menu } from "@base-ui/react/menu";

export function ProjectCard() {
  return (
    <div className="rounded-xl p-1">
      {/* expect-next-line: systomic/concentric-radius */}
      <img className="rounded-md" src="/cover.png" alt="" />
    </div>
  );
}

export function ProjectMenu({ items }: { items: string[] }) {
  return (
    <Menu.Popup className="rounded-lg p-1">
      {items.map((item) => (
        // expect-next-line: systomic/concentric-radius
        <Menu.Item key={item} className="rounded-md px-2 py-1.5">
          {item}
        </Menu.Item>
      ))}
    </Menu.Popup>
  );
}

export function Panel() {
  return (
    <div style={{ borderRadius: 50, padding: 20 }}>
      {/* expect-next-line: systomic/concentric-radius */}
      <div style={{ borderRadius: 24 }} />
    </div>
  );
}

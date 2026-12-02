import { Menu } from "@base-ui/react/menu";

export function ProjectCard() {
  return (
    <div className="rounded-xl p-1">
      <img className="rounded-lg" src="/cover.png" alt="" />
    </div>
  );
}

export function ProjectMenu({ items }: { items: string[] }) {
  return (
    <Menu.Popup className="rounded-lg p-1">
      {items.map((item) => (
        <Menu.Item key={item} className="rounded-sm px-2 py-1.5">
          {item}
        </Menu.Item>
      ))}
    </Menu.Popup>
  );
}

/** 50 − 20 = 30. */
export function Panel() {
  return (
    <div style={{ borderRadius: 50, padding: 20 }}>
      <div style={{ borderRadius: 30 }} />
    </div>
  );
}

/** Padding larger than the radius: the corners aren't nested visually. */
export function Article() {
  return (
    <article className="rounded-lg p-6">
      <img className="rounded-md" src="/hero.png" alt="" />
    </article>
  );
}

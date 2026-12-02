import { DropdownMenu } from "radix-ui";

export function Menu() {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Content className="origin-(--radix-dropdown-menu-content-transform-origin) data-[state=open]:animate-in data-[state=open]:zoom-in-95" />
      {/* A button scaling itself is not an overlay. */}
      <button className="transition-transform active:scale-95" />
    </DropdownMenu.Root>
  );
}

import { DropdownMenu } from "radix-ui";

export function Menu() {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Content forceMount className="origin-(--radix-dropdown-menu-content-transform-origin) transition-transform data-[state=closed]:scale-95 data-[state=open]:scale-100" />
      {/* A button scaling itself is not an overlay. */}
      <button className="transition-transform active:scale-95" />
    </DropdownMenu.Root>
  );
}

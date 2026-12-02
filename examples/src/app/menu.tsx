import { DropdownMenu } from "radix-ui";

export function Menu() {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Content className="data-[state=open]:animate-in data-[state=open]:zoom-in-95" />
      <button className="transition-transform active:scale-95" />
    </DropdownMenu.Root>
  );
}

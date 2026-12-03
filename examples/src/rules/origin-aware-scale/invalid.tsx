import { DropdownMenu } from "radix-ui";

export function Menu() {
  return (
    <DropdownMenu.Root>
      {/* expect-next-line: systomic/origin-aware-scale */}
      <DropdownMenu.Content className="data-[state=open]:animate-in data-[state=open]:zoom-in-95" />
    </DropdownMenu.Root>
  );
}

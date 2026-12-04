import { DropdownMenu } from "radix-ui";

export function Menu() {
  return (
    <DropdownMenu.Root>
      {/* expect-next-line: systomic/origin-aware-scale */}
      <DropdownMenu.Content className="transition-transform data-[state=closed]:scale-95 data-[state=open]:scale-100" />
    </DropdownMenu.Root>
  );
}

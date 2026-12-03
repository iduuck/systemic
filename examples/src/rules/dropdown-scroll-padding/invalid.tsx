import { Select } from "radix-ui";

export function TeamSelect() {
  return (
    <Select.Root>
      {/* expect-next-line: systomic/dropdown-scroll-padding */}
      <Select.Content className="max-h-64 overflow-y-auto p-1">
        <Select.Item value="general">General</Select.Item>
      </Select.Content>
    </Select.Root>
  );
}

export function SearchResults() {
  return (
    // expect-next-line: systomic/dropdown-scroll-padding
    <ul role="listbox" style={{ overflowY: "auto", paddingBlock: 4 }}>
      <li role="option">Finance</li>
    </ul>
  );
}

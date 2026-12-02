import { Select } from "radix-ui";

export function TeamSelect() {
  return (
    <Select.Root>
      <Select.Content className="max-h-64 overflow-y-auto p-1 scroll-py-1">
        <Select.Item value="general">General</Select.Item>
      </Select.Content>
    </Select.Root>
  );
}

export function SearchResults() {
  return (
    <ul role="listbox" style={{ overflowY: "auto", paddingBlock: 4, scrollPaddingBlock: 4 }}>
      <li role="option">Finance</li>
    </ul>
  );
}

/** Scrolling content that isn't a dropdown list. */
export function Article() {
  return <article className="max-h-96 overflow-y-auto p-6" />;
}

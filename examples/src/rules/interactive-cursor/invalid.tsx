export function SaveButton() {
  return (
    // expect-next-line: systemic/interactive-cursor
    <button type="submit" className="rounded-md px-3 py-1.5">
      Save
    </button>
  );
}

export function Tabs({ onSelect }: { onSelect: (tab: string) => void }) {
  return (
    <div role="tablist">
      {/* expect-next-line: systemic/interactive-cursor */}
      <div role="tab" className="px-3" onClick={() => onSelect("general")}>
        General
      </div>
    </div>
  );
}

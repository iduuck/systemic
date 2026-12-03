import { Button } from "@/design-system/button";

export function Toolbar() {
  return (
    <>
      {/* expect-next-line: systomic/component-overrides systomic/component-overrides */}
      <Button className="h-[52px] bg-red-500">Save</Button>
      {/* expect-next-line: systomic/component-overrides */}
      <Button style={{ height: 52 }}>Cancel</Button>
    </>
  );
}

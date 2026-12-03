import { Banner } from "@/design-system/banner";
import { Button } from "@/design-system/button";
import { Card } from "@/design-system/card";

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

export function Settings() {
  return (
    <>
      {/* expect-next-line: systomic/component-overrides systomic/component-overrides systomic/component-overrides */}
      <Banner className="w-full h-20 bg-red-500" tone="danger">
        Something went wrong.
      </Banner>
      {/* expect-next-line: systomic/component-overrides systomic/component-overrides */}
      <Card className="mt-6 w-96 bg-muted" style={{ maxWidth: 480 }}>
        Profile
      </Card>
    </>
  );
}

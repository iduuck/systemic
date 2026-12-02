import { Check, Copy } from "lucide-react";
import { Button } from "@/design-system/button";

export function Page({ copied, count }: { copied: boolean; count: number }) {
  return (
    <main className="h-screen">
      <Button className="mt-4 h-[52px] bg-red-500 focus:ring-2" style={{ height: 52 }}>
        {copied ? <Check /> : <Copy />}
      </Button>
      <span>{count}</span>
    </main>
  );
}

import { Check, Copy } from "lucide-react";
import { Button } from "@/design-system/button";

export function Page({ copied }: { copied: boolean }) {
  return (
    <main className="h-screen">
      <Button className="mt-4 h-[52px] bg-red-500 focus:ring-2" style={{ height: 52 }}>
        {copied ? <Check /> : <Copy />}
      </Button>
    </main>
  );
}

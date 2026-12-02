import { Check, Copy } from "lucide-react";
import { AnimatePresence } from "motion/react";

export function CopyButton({ copied }: { copied: boolean }) {
  return (
    <button>
      {/* expect-next-line: systemic/animated-icon-swap */}
      {copied ? <Check /> : <Copy />}
    </button>
  );
}

export function UnkeyedSwap({ copied }: { copied: boolean }) {
  return (
    <AnimatePresence mode="popLayout" initial={false}>
      {/* expect-next-line: systemic/animated-icon-swap */}
      {copied ? <Check /> : <Copy />}
    </AnimatePresence>
  );
}

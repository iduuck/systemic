import { Check, Copy } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";

export function CopyButton({ copied }: { copied: boolean }) {
  return (
    <button>
      <AnimatePresence mode="popLayout" initial={false}>
        {copied ? (
          <motion.span key="check" initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
            <Check />
          </motion.span>
        ) : (
          <motion.span key="copy" initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
            <Copy />
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  );
}

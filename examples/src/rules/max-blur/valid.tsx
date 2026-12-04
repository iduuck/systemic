import { motion } from "motion/react";

export function Overlay() {
  return <div className="fixed inset-0 bg-black/40 backdrop-blur-md" />;
}

/** 2 to 5px is enough to soften a reveal. */
export function Reveal() {
  return (
    <motion.h1 initial={{ filter: "blur(4px)", opacity: 0 }} animate={{ filter: "blur(0px)", opacity: 1 }}>
      Hello
    </motion.h1>
  );
}

import { motion } from "motion/react";

export function Overlay() {
  // expect-next-line: systomic/max-blur
  return <div className="fixed inset-0 bg-black/40 backdrop-blur-2xl" />;
}

export function Reveal() {
  return (
    <motion.h1
      // expect-next-line: systomic/max-blur
      initial={{ filter: "blur(32px)", opacity: 0 }}
      animate={{ filter: "blur(0px)", opacity: 1 }}
    >
      Hello
    </motion.h1>
  );
}

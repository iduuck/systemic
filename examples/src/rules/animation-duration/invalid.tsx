import * as stylex from "@stylexjs/stylex";
import { motion } from "motion/react";
import { DropdownMenu, Tooltip } from "radix-ui";

const styles = stylex.create({
  card: {
    // expect-next-line: systomic/animation-duration
    transition: "opacity 400ms ease-out",
  },
});

export function Toolbar() {
  return (
    <>
      {/* expect-next-line: systomic/animation-duration */}
      <button className="transition-transform duration-300 active:scale-95">Save</button>
      <DropdownMenu.Root>
        {/* expect-next-line: systomic/animation-duration */}
        <DropdownMenu.Content className="transition-opacity duration-[400ms]" />
      </DropdownMenu.Root>
      <Tooltip.Root>
        {/* expect-next-line: systomic/animation-duration */}
        <Tooltip.Content className="transition-opacity duration-300" />
      </Tooltip.Root>
      <div {...stylex.props(styles.card)} />
      {/* expect-next-line: systomic/animation-duration */}
      <motion.div animate={{ opacity: 1 }} transition={{ duration: 0.6 }} />
    </>
  );
}

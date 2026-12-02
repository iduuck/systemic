import { motion } from "motion/react";
import { Dialog, DropdownMenu } from "radix-ui";

export function Toolbar() {
  return (
    <>
      <button className="transition-transform duration-150 active:scale-95">Save</button>
      <DropdownMenu.Root>
        <DropdownMenu.Content className="transition-opacity duration-200" />
      </DropdownMenu.Root>
      {/* Modals and drawers may take up to 500ms. */}
      <Dialog.Root>
        <Dialog.Content className="transition-transform duration-500" />
      </Dialog.Root>
      {/* Loops are a cycle, not a UI transition. */}
      <div className="animate-spin duration-1000" />
      <motion.div animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity }} />
      <motion.div animate={{ opacity: 1 }} transition={{ duration: 0.2 }} />
    </>
  );
}

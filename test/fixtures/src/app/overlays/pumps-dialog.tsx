import { Dialog } from "radix-ui";
import { useState } from "react";

/** Brings its own trigger and open state: rendering it conditionally gates a feature. */
export function PumpsDialog({ pumps }: { pumps: string[] }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger>Pumps ({pumps.length})</Dialog.Trigger>
      <Dialog.Content />
    </Dialog.Root>
  );
}

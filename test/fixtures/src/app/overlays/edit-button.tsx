import { Dialog, Transition } from "@headlessui/react";
import { useState } from "react";

/** Opens its own dialog; the open state sits on the transition around it. */
export function EditButton() {
  const [open, setOpen] = useState(false);
  return (
    <Transition show={open}>
      <Dialog onClose={() => setOpen(false)} />
    </Transition>
  );
}

import { Dialog } from "radix-ui";
import { memo } from "react";

function Details() {
  return (
    <Dialog.Root>
      <Dialog.Content />
    </Dialog.Root>
  );
}

export default memo(Details);

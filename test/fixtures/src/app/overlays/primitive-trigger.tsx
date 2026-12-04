import * as D from "@radix-ui/react-dialog";

/** Opens the surrounding dialog, imported under another name. */
export function OpenButton() {
  return <D.Trigger>Open</D.Trigger>;
}

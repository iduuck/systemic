import { Dialog, DialogContent } from "./dialog";

/** An app wrapper whose name doesn't look like an overlay, opened by its parent. */
export function PumpDetails({ id }: { id: string }) {
  return (
    <Dialog>
      <DialogContent>{id}</DialogContent>
    </Dialog>
  );
}

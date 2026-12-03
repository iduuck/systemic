import { Dialog } from "radix-ui";

export function CloseButton() {
  return (
    // expect-next-line: systomic/hit-slop
    <Dialog.Close className="size-4 text-gray-500">
      <span className="sr-only">Close</span>
    </Dialog.Close>
  );
}

export function ColorKnob({ onPointerDown }: { onPointerDown: () => void }) {
  return (
    // expect-next-line: systomic/hit-slop
    <div role="slider" aria-valuenow={50} className="absolute size-3 rounded-full" onPointerDown={onPointerDown} />
  );
}

export function RemoveTag() {
  return (
    // expect-next-line: systomic/hit-slop
    <button type="button" aria-label="Remove" style={{ width: 14, height: 14 }} />
  );
}

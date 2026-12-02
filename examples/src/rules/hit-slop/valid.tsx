import { Dialog } from "radix-ui";

/** 16px visible, 24px to hit. */
export function CloseButton() {
  return (
    <Dialog.Close className="relative size-4 text-gray-500 after:absolute after:-inset-1">
      <span className="sr-only">Close</span>
    </Dialog.Close>
  );
}

export function ColorKnob({ onPointerDown }: { onPointerDown: () => void }) {
  return (
    <div
      role="slider"
      aria-valuenow={50}
      className="absolute size-3 rounded-full after:absolute after:-inset-1.5"
      onPointerDown={onPointerDown}
    />
  );
}

/** Inline links and buttons without a fixed size grow with their text. */
export function Terms() {
  return (
    <a href="/terms" className="underline">
      Terms
    </a>
  );
}

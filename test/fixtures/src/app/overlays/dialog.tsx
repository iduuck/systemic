import * as DialogPrimitive from "@radix-ui/react-dialog";

// shadcn/ui style wrappers.
export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;

export function DialogContent({ children }: { children?: React.ReactNode }) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Content>{children}</DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

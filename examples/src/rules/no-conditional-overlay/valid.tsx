import { Dialog } from "radix-ui";

export function Settings({ confirming, setConfirming }: { confirming: boolean; setConfirming: (open: boolean) => void }) {
  return (
    <div>
      <ConfirmDialog open={confirming} onOpenChange={setConfirming} />
      <Dialog.Root open={confirming} onOpenChange={setConfirming} />
    </div>
  );
}

import { Dialog } from "radix-ui";

export function Settings({ confirming }: { confirming: boolean }) {
  return (
    <div>
      {/* expect-next-line: systemic/no-conditional-overlay */}
      {confirming && <ConfirmDialog />}
      {/* expect-next-line: systemic/no-conditional-overlay */}
      {confirming ? <Dialog.Root /> : null}
    </div>
  );
}

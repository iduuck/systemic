import { TextMorph } from "torph/react";
import { TextMorph as Morph } from "torph";

export function CopyButton({ copied }: { copied: boolean }) {
  return (
    <button>
      <TextMorph>{copied ? "Copied" : "Copy"}</TextMorph>
    </button>
  );
}

export function copied(span: HTMLElement) {
  const morph = new Morph({ element: span });
  morph.update("Copied");
  setTimeout(() => morph.update("Copy"), 1500);
}

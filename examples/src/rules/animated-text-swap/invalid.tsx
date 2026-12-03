export function CopyButton({ copied }: { copied: boolean }) {
  return (
    <button>
      {/* expect-next-line: systomic/animated-text-swap */}
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

export function copied(span: HTMLElement) {
  // expect-next-line: systomic/animated-text-swap
  span.textContent = "Copied";
  setTimeout(() => (span.textContent = "Copy"), 1500);
}

const escape = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Escapes text and turns `backticks` into <code>. */
export function inlineCode(text: string) {
  return escape(text).replace(/`([^`]+)`/g, "<code>$1</code>");
}

export function SaveButton() {
  return (
    <button type="submit" className="cursor-pointer rounded-md px-3 py-1.5 disabled:cursor-not-allowed">
      Save
    </button>
  );
}

/** A deliberate cursor counts: drag handles keep `cursor-grab`. */
export function DragHandle() {
  return <div role="slider" aria-valuenow={0} className="cursor-grab" />;
}

/** Links with `href` get the pointer from the browser; text inputs keep the text cursor. */
export function Footer() {
  return (
    <footer>
      <a href="/terms">Terms</a>
      <input type="email" className="w-full" />
    </footer>
  );
}

/** Classes passed in from props may carry the cursor. */
export function Trigger({ className, ...props }: { className?: string }) {
  return <button type="button" className={className} {...props} />;
}

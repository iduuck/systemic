export function SaveButton() {
  return (
    <button type="submit" className="rounded-md px-3 py-1.5 select-none">
      Save
    </button>
  );
}

/** A deliberate choice counts: a button that shows a value people copy keeps `select-text`. */
export function CopyableId({ id }: { id: string }) {
  return (
    <button type="button" className="font-mono select-text">
      {id}
    </button>
  );
}

/** Inline styles count too. Links with `href` and text inputs keep their text selectable. */
export function Footer({ onClose }: { onClose: () => void }) {
  return (
    <footer>
      <a href="/terms">Terms</a>
      <input type="email" className="w-full" />
      <span role="button" tabIndex={0} style={{ userSelect: "none" }} onClick={onClose}>
        Close
      </span>
    </footer>
  );
}

/** Classes passed in from props may carry it. */
export function Trigger({ className, ...props }: { className?: string }) {
  return <button type="button" className={className} {...props} />;
}

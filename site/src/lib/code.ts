// Code snippets rendered with @pierre/diffs (https://diffs.com) at build time.
// The output is static: a <diffs-container> with a declarative shadow root, no client JS.
// Lint findings are marked in the HTML afterwards: a wavy underline on the flagged range and a
// tinted line. The messages sit next to the shadow root as hidden light DOM ([data-lint-notes]);
// LintTooltip.astro shows the matching one when a mark is hovered, focused or tapped.
import { preloadFile } from "@pierre/diffs/ssr";
import { inlineCode } from "./inline-code";

export interface Flag {
  /** 1-based line of the start of the range. */
  line: number;
  /** 0-based character offset in `line`. */
  column: number;
  endLine: number;
  /** 0-based, exclusive. */
  endColumn: number;
  severity: "error" | "warning";
  rule: string;
  message: string;
}

export interface CodeOptions {
  name: string;
  contents: string;
  lang?: string;
  /** Show the file header (the name). */
  header?: boolean;
  /** Default: shown from three lines on. */
  lineNumbers?: boolean;
  flags?: Flag[];
  /** Lines (1-based) in focus; the others are dimmed as context. */
  focus?: number[];
}

// Styles inside the shadow root. Colors come from the page tokens (custom properties inherit
// into shadow trees).
const unsafeCSS = `
  [data-lint] {
    text-decoration-line: underline;
    text-decoration-style: wavy;
    text-decoration-color: var(--lint-color);
    text-decoration-thickness: 1px;
    text-decoration-skip-ink: none;
    text-underline-offset: 3px;
  }
  /* Hit slop: a larger invisible hover/tap area around the mark, without moving the text. */
  [data-lint] { position: relative; cursor: help; border-radius: 4px; }
  [data-lint]::after { content: ""; position: absolute; inset: -4px -3px; }
  /* The highlight grows outwards with a spread shadow (no layout shift). It is opaque, so the
     pieces of a mark that spans several tokens overlap without seams. */
  [data-lint][data-active] {
    --lint-highlight: color-mix(in oklab, var(--lint-color) 16%, var(--surface));
    background: var(--lint-highlight);
    box-shadow: 0 0 0 3px var(--lint-highlight);
  }
  [data-lint]:focus-visible { outline: 2px solid var(--accent); outline-offset: 3px; }
  [data-lint="error"] { --lint-color: var(--danger); }
  [data-lint="warning"] { --lint-color: var(--warn); }
  [data-line][data-flagged="error"] { background: color-mix(in oklab, var(--danger) 7%, transparent); }
  [data-line][data-flagged="warning"] { background: color-mix(in oklab, var(--warn) 9%, transparent); }
  [data-column-number][data-flagged="error"] { color: var(--danger); }
  [data-column-number][data-flagged="warning"] { color: var(--warn); }
  /* Even insets: 12px under a file header; 16px around blocks without one, and 16px before the
     text when there are no line numbers (the library leaves 8px on top and 6.5px on the left). */
  pre[data-file] { padding-block: 12px; }
  /* auto, not the library's scroll: with always-visible scrollbars (a macOS setting), scroll
     reserves a track under every block, even when nothing overflows. */
  pre[data-file] code[data-code] { padding-block: 0; overflow-x: auto; scrollbar-width: thin; }
  pre[data-file]:not([data-diffs-header] + pre) { padding-block: 16px; }
  pre[data-disable-line-numbers] [data-line] { padding-inline-start: 16px; }
  /* Line numbers start 16px in too, under the file header's icon. */
  [data-gutter] { padding-inline-start: 4px; }
  /* Lines as wide as their text (at least the column), so the right padding is still there at
     the end of a horizontal scroll instead of only at the visible edge. */
  code[data-code] { grid-template-columns: min-content minmax(max-content, 1fr); }
  [data-line] { padding-inline-end: 20px; }
`;

const ENTITY = /&(?:[a-z]+|#\d+|#x[0-9a-f]+);/gi;

/** Splits text (with HTML entities) into display characters. */
function chars(text: string): string[] {
  const out: string[] = [];
  let i = 0;
  for (const m of text.matchAll(ENTITY)) {
    for (const c of text.slice(i, m.index)) out.push(c);
    out.push(m[0]);
    i = m.index! + m[0].length;
  }
  for (const c of text.slice(i)) out.push(c);
  return out;
}

/** Wraps the characters [start, end) of a line's HTML (flat token spans) in lint marks. */
function markRange(html: string, start: number, end: number, severity: string, id: number): string {
  let pos = 0;
  let first = true;
  return html.replace(/<[^>]+>|[^<]+/g, (part) => {
    if (part.startsWith("<")) return part;
    const cs = chars(part);
    let out = "";
    let open = false;
    for (const c of cs) {
      const inside = pos >= start && pos < end;
      if (inside && !open) {
        // Only the first piece of a mark is a tab stop.
        out += `<span data-lint="${severity}" data-lint-id="${id}"${first ? ' tabindex="0"' : ""}>`;
        first = false;
        open = true;
      } else if (!inside && open) {
        out += "</span>";
        open = false;
      }
      out += c;
      pos++;
    }
    if (open) out += "</span>";
    return out;
  });
}

function lineLength(html: string) {
  return chars(html.replace(/<[^>]+>/g, "")).length;
}

function applyFlags(html: string, flags: Flag[]) {
  for (const [id, flag] of flags.entries()) {
    for (let line = flag.line; line <= flag.endLine; line++) {
      const open = new RegExp(`(<div data-line="${line}"[^>]*?)(>)([^]*?)(</div>)`);
      html = html.replace(open, (_m, tag: string, gt: string, inner: string, close: string) => {
        const start = line === flag.line ? flag.column : 0;
        const end = line === flag.endLine ? flag.endColumn : lineLength(inner);
        // Leading indentation of continuation lines stays unmarked.
        const indent = line === flag.line ? 0 : (inner.replace(/<[^>]+>/g, "").match(/^\s*/)?.[0].length ?? 0);
        const flagged = tag.includes("data-flagged") ? tag : `${tag} data-flagged="${flag.severity}"`;
        return `${flagged}${gt}${markRange(inner, Math.max(start, indent), end, flag.severity, id)}${close}`;
      });
      html = html.replace(
        new RegExp(`(<div data-line-type="[^"]*" data-column-number="${line}")(?![^>]*data-flagged)`),
        `$1 data-flagged="${flag.severity}"`,
      );
    }
  }
  return html;
}

function notesHTML(flags: Flag[]) {
  return flags
    .map(
      (f, id) => `<div class="lint-note" data-severity="${f.severity}" data-lint-note="${id}">
  <svg viewBox="0 0 16 16" aria-hidden="true">${
    f.severity === "error"
      ? '<circle cx="8" cy="8" r="6.25" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="m5.75 5.75 4.5 4.5m0-4.5-4.5 4.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>'
      : '<path d="M7.13 2.5a1 1 0 0 1 1.74 0l5.2 9.25A1 1 0 0 1 13.2 13.25H2.8a1 1 0 0 1-.87-1.5Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M8 6.25v3M8 11.1v.01" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>'
  }</svg>
  <p><span class="lint-rule">${f.rule}</span> ${inlineCode(f.message)}</p>
</div>`,
    )
    .join("");
}

export async function renderCode({ name, contents, lang, header = true, lineNumbers, flags = [], focus }: CodeOptions) {
  contents = contents.replace(/\n+$/, "");
  const showNumbers = lineNumbers ?? contents.split("\n").length >= 3;

  const { prerenderedHTML } = await preloadFile({
    file: { name, contents, ...(lang ? { lang: lang as never } : {}) },
    options: {
      theme: { light: "pierre-light", dark: "pierre-dark" },
      disableFileHeader: !header,
      disableLineNumbers: !showNumbers,
      overflow: "scroll",
      unsafeCSS: focus
        ? `${unsafeCSS}\n  [data-line]${focus.map((n) => `:not([data-line="${n}"])`).join("")} { opacity: 0.4; }`
        : unsafeCSS,
    },
  });

  const notes = flags.length ? `<div data-lint-notes hidden>${notesHTML(flags)}</div>` : "";

  return `<diffs-container class="code-file"><template shadowrootmode="open">${applyFlags(prerenderedHTML, flags)}</template>${notes}</diffs-container>`;
}

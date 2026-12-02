import type { Policy } from "./annotations.ts";
import { commentAbove, policyAbove } from "./annotations.ts";
import { findDeclaration, type ParsedModule, type ResolveSettings } from "./modules.ts";

export interface ResolvedPolicy {
  policy: Policy;
  /** File that holds the annotation. */
  file: string;
}

/** `@systemic-allow` policy of a component used in `current`, declared locally or imported. */
export function policyOfComponent(current: ParsedModule, local: string, settings: ResolveSettings): ResolvedPolicy | null {
  const found = findDeclaration(current, local, settings);
  if (!found) return null;
  for (const anchor of found.anchors) {
    const policy = policyAbove(found.module.text, found.module.comments, anchor);
    if (policy) return { policy, file: found.module.file };
  }
  return null;
}

/** Whether a component used in `current` carries a tag like `@systemic-overlay` in the comment above its declaration. */
export function componentHasTag(current: ParsedModule, local: string, tag: string, settings: ResolveSettings): boolean {
  const found = findDeclaration(current, local, settings);
  if (!found) return false;
  const pattern = new RegExp(`${tag.replace(/[-]/g, "\\-")}(?![\\w-])`);
  return found.anchors.some((anchor) => {
    const comment = commentAbove(found.module.text, found.module.comments, anchor);
    return comment !== null && pattern.test(comment);
  });
}

/**
 * Values of a tag like `@systemic-parts A B|C` in the comment above a component's declaration,
 * one array per tag line. `null` when the component has no such tag.
 */
export function componentTagValues(
  current: ParsedModule,
  local: string,
  tag: string,
  settings: ResolveSettings,
): { values: string[]; file: string } | null {
  const found = findDeclaration(current, local, settings);
  if (!found) return null;
  const pattern = new RegExp(`${tag.replace(/[-]/g, "\\-")}(?![\\w-])([^\\n]*)`, "g");
  for (const anchor of found.anchors) {
    const comment = commentAbove(found.module.text, found.module.comments, anchor);
    if (comment === null) continue;
    const values = [...comment.matchAll(pattern)].flatMap((match) =>
      (match[1] ?? "")
        .replace(/\*\/.*$/, "")
        .replace(/^\s*\*?/, "")
        .split(/[\s,]+/)
        .filter(Boolean),
    );
    if (values.length > 0) return { values, file: found.module.file };
  }
  return null;
}

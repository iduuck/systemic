import type { Policy } from "./annotations.ts";
import { policyAbove } from "./annotations.ts";
import { findDeclaration, type ParsedModule, type ResolveSettings } from "./modules.ts";

export interface ResolvedPolicy {
  policy: Policy;
  /** File that holds the annotation. */
  file: string;
}

/** `@system-allow` policy of a component used in `current`, declared locally or imported. */
export function policyOfComponent(current: ParsedModule, local: string, settings: ResolveSettings): ResolvedPolicy | null {
  const found = findDeclaration(current, local, settings);
  if (!found) return null;
  for (const anchor of found.anchors) {
    const policy = policyAbove(found.module.text, found.module.comments, anchor);
    if (policy) return { policy, file: found.module.file };
  }
  return null;
}

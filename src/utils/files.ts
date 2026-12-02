import path from "node:path";
import type { Context } from "@oxlint/plugins";
import { packageRoot } from "./modules.ts";

/** Whether the linted file matches one of the globs (relative to the nearest package.json). */
export function fileMatches(context: Context, patterns: string[] | undefined): boolean {
  if (!patterns || patterns.length === 0) return false;
  const root = packageRoot(path.dirname(context.filename));
  const relative = path.relative(root, context.filename).split(path.sep).join("/");
  return patterns.some((pattern) => path.matchesGlob(relative, pattern));
}

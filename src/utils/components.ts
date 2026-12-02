import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import type { ESTree } from "@oxlint/plugins";
import { parseSync } from "oxc-parser";
import { type Policy, policyAbove } from "./annotations.ts";
import { followsPackage, resolvePackage, splitSpecifier } from "./packages.ts";

const EXTENSIONS = [".tsx", ".ts", ".d.ts", ".jsx", ".js", ".mts", ".d.mts", ".mjs"];
/** For a `.js` path, try the source / declaration file next to it first. */
const TS_SIBLINGS = [".tsx", ".ts", ".d.ts", ".mts", ".d.mts"];
const JS_EXTENSION = /\.(m|c)?jsx?$/;
const MAX_DEPTH = 8;

interface CommentLike {
  type: string;
  value: string;
  start?: number;
  end?: number;
  range?: [number, number];
}

export interface ParsedModule {
  file: string;
  text: string;
  program: ESTree.Program;
  comments: readonly CommentLike[];
}

export interface ResolvedPolicy {
  policy: Policy;
  /** File that holds the annotation. */
  file: string;
}

export interface ResolveSettings {
  /** Import alias prefix → folder relative to the package root. Default `{ "@/": "src/" }`. */
  alias?: Record<string, string>;
  /** Packages (globs) whose components are checked. Default: every installed package. */
  packages?: string[];
  /** `exports` conditions, in order. Default `["source", "types", "import", "module", "default", "require"]`. */
  conditions?: string[];
}

const moduleCache = new Map<string, { mtimeMs: number; module: ParsedModule | null }>();

function loadModule(file: string): ParsedModule | null {
  let mtimeMs: number;
  try {
    mtimeMs = statSync(file).mtimeMs;
  } catch {
    return null;
  }
  const cached = moduleCache.get(file);
  if (cached && cached.mtimeMs === mtimeMs) return cached.module;
  let module: ParsedModule | null = null;
  try {
    const text = readFileSync(file, "utf8");
    const result = parseSync(file, text);
    module = { file, text, program: result.program as unknown as ESTree.Program, comments: result.comments };
  } catch {
    module = null;
  }
  moduleCache.set(file, { mtimeMs, module });
  return module;
}

const rootCache = new Map<string, string>();

/** Nearest folder with a `package.json`, starting at `dir`. */
export function packageRoot(dir: string): string {
  const cached = rootCache.get(dir);
  if (cached) return cached;
  let current = dir;
  while (!existsSync(path.join(current, "package.json"))) {
    const parent = path.dirname(current);
    if (parent === current) {
      current = dir;
      break;
    }
    current = parent;
  }
  rootCache.set(dir, current);
  return current;
}

function withExtension(base: string): string | null {
  const stem = base.replace(JS_EXTENSION, "");
  const candidates = [
    ...(stem !== base ? TS_SIBLINGS.map((ext) => stem + ext) : []),
    base,
    ...EXTENSIONS.map((ext) => base + ext),
    ...EXTENSIONS.map((ext) => path.join(base, `index${ext}`)),
  ];
  for (const candidate of candidates) {
    try {
      if (statSync(candidate).isFile()) return candidate;
    } catch {
      // try next
    }
  }
  return null;
}

/** Resolve a relative, aliased or package import to a file. */
export function resolveImport(fromFile: string, specifier: string, settings: ResolveSettings): string | null {
  const dir = path.dirname(fromFile);
  if (specifier.startsWith("./") || specifier.startsWith("../")) return withExtension(path.resolve(dir, specifier));
  const alias = settings.alias ?? { "@/": "src/" };
  for (const [prefix, target] of Object.entries(alias)) {
    if (specifier.startsWith(prefix)) {
      return withExtension(path.resolve(packageRoot(dir), target, specifier.slice(prefix.length)));
    }
  }
  const parsed = splitSpecifier(specifier);
  if (!parsed || !followsPackage(parsed.name, settings.packages)) return null;
  return resolvePackage(fromFile, specifier, withExtension, settings.conditions);
}

type Statement = ESTree.Program["body"][number];

/** Policy above the top-level declaration of `local` in `module`. */
function policyOfLocal(module: ParsedModule, local: string): Policy | null {
  for (const statement of module.program.body) {
    const declaration = declarationOf(statement);
    if (!declaration) continue;
    if (declares(declaration, local)) return policyAbove(module.text, module.comments, statement.start);
  }
  return null;
}

function declarationOf(statement: Statement): ESTree.Node | null {
  if (statement.type === "ExportNamedDeclaration" || statement.type === "ExportDefaultDeclaration") {
    return (statement.declaration as ESTree.Node | null) ?? null;
  }
  return statement as ESTree.Node;
}

function declares(node: ESTree.Node, name: string): boolean {
  if (
    (node.type === "FunctionDeclaration" || node.type === "TSDeclareFunction" || node.type === "ClassDeclaration") &&
    node.id?.name === name
  ) {
    return true;
  }
  if (node.type === "VariableDeclaration") {
    return node.declarations.some((declarator) => declarator.id.type === "Identifier" && declarator.id.name === name);
  }
  return false;
}

function exportedName(node: ESTree.ModuleExportName): string {
  return node.type === "Identifier" ? node.name : String(node.value);
}

/** Find the `@system-allow` policy of the export `name` of `file`, following re-exports. */
export function policyOfExport(
  file: string,
  name: string,
  settings: ResolveSettings,
  depth = 0,
  seen = new Set<string>(),
): ResolvedPolicy | null {
  const key = `${file}#${name}`;
  if (depth > MAX_DEPTH || seen.has(key)) return null;
  seen.add(key);
  const module = loadModule(file);
  if (!module) return null;

  const found = (policy: Policy | null): ResolvedPolicy | null => (policy ? { policy, file } : null);
  const follow = (source: string, imported: string) => {
    const target = resolveImport(file, source, settings);
    return target ? policyOfExport(target, imported, settings, depth + 1, seen) : null;
  };

  const starSources: string[] = [];
  for (const statement of module.program.body) {
    if (statement.type === "ExportDefaultDeclaration" && name === "default") {
      const declaration = statement.declaration;
      const direct = policyAbove(module.text, module.comments, statement.start);
      if (direct) return { policy: direct, file };
      if (declaration.type === "Identifier") return found(policyOfLocal(module, declaration.name));
      return null;
    }
    if (statement.type === "ExportNamedDeclaration") {
      if (statement.declaration && declares(statement.declaration as ESTree.Node, name)) {
        return found(policyAbove(module.text, module.comments, statement.start));
      }
      for (const specifier of statement.specifiers) {
        if (exportedName(specifier.exported) !== name) continue;
        const local = exportedName(specifier.local);
        if (statement.source) return follow(statement.source.value, local);
        return found(policyOfLocal(module, local)) ?? followImport(module, local, settings, depth, seen);
      }
    }
    if (statement.type === "ExportAllDeclaration" && !statement.exported) starSources.push(statement.source.value);
  }
  for (const source of starSources) {
    const result = follow(source, name);
    if (result) return result;
  }
  return null;
}

/** `import { X } from "./x"; export { X };` */
function followImport(
  module: ParsedModule,
  local: string,
  settings: ResolveSettings,
  depth: number,
  seen: Set<string>,
): ResolvedPolicy | null {
  for (const statement of module.program.body) {
    if (statement.type !== "ImportDeclaration") continue;
    for (const specifier of statement.specifiers) {
      if (specifier.local.name !== local || specifier.type === "ImportNamespaceSpecifier") continue;
      const imported = specifier.type === "ImportDefaultSpecifier" ? "default" : exportedName(specifier.imported);
      const target = resolveImport(module.file, statement.source.value, settings);
      return target ? policyOfExport(target, imported, settings, depth + 1, seen) : null;
    }
  }
  return null;
}

/** Policy of a component used in the current file, declared locally or imported. */
export function policyOfComponent(current: ParsedModule, local: string, settings: ResolveSettings): ResolvedPolicy | null {
  const policy = policyOfLocal(current, local);
  if (policy) return { policy, file: current.file };
  return followImport(current, local, settings, 0, new Set());
}

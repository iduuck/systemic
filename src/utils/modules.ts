import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import type { ESTree } from "@oxlint/plugins";
import { parseSync } from "oxc-parser";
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

export interface ResolveSettings {
  /** Import alias prefix to folder relative to the package root. Default `{ "@/": "src/" }`. */
  alias?: Record<string, string>;
  /** Packages (globs) whose components are checked. Default: every installed package. */
  packages?: string[];
  /** `exports` conditions, in order. Default `["source", "types", "import", "module", "default", "require"]`. */
  conditions?: string[];
}

const moduleCache = new Map<string, { mtimeMs: number; module: ParsedModule | null }>();

export function loadModule(file: string): ParsedModule | null {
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

/** A top-level declaration found in some module. */
export interface Found {
  module: ParsedModule;
  /** The declaration: function, class, variable declarator, interface or type alias. */
  node: ESTree.Node;
  /** Offsets where a leading comment may describe the declaration, most specific first. */
  anchors: number[];
}

function declarationOf(statement: Statement): ESTree.Node | null {
  if (statement.type === "ExportNamedDeclaration" || statement.type === "ExportDefaultDeclaration") {
    return (statement.declaration as ESTree.Node | null) ?? null;
  }
  return statement as ESTree.Node;
}

/** The node declaring `name` inside a declaration statement, if any. */
function declared(node: ESTree.Node, name: string): ESTree.Node | null {
  switch (node.type) {
    case "FunctionDeclaration":
    case "TSDeclareFunction":
    case "ClassDeclaration":
    case "TSInterfaceDeclaration":
    case "TSTypeAliasDeclaration":
    case "TSEnumDeclaration":
      return node.id?.name === name ? node : null;
    case "VariableDeclaration":
      return (
        node.declarations.find((declarator) => declarator.id.type === "Identifier" && declarator.id.name === name) ??
        null
      );
    default:
      return null;
  }
}

function exportedName(node: ESTree.ModuleExportName): string {
  return node.type === "Identifier" ? node.name : String(node.value);
}

/** Top-level declaration of `local` in `module` (not following imports). */
export function findLocal(module: ParsedModule, local: string): Found | null {
  for (const statement of module.program.body) {
    const declaration = declarationOf(statement);
    const node = declaration ? declared(declaration, local) : null;
    if (node) return { module, node, anchors: [statement.start] };
  }
  return null;
}

/** Find the export `name` of `file`, following re-exports and barrel files. */
export function findExport(
  file: string,
  name: string,
  settings: ResolveSettings,
  depth = 0,
  seen = new Set<string>(),
): Found | null {
  const key = `${file}#${name}`;
  if (depth > MAX_DEPTH || seen.has(key)) return null;
  seen.add(key);
  const module = loadModule(file);
  if (!module) return null;

  const follow = (source: string, imported: string) => {
    const target = resolveImport(file, source, settings);
    return target ? findExport(target, imported, settings, depth + 1, seen) : null;
  };

  const starSources: string[] = [];
  for (const statement of module.program.body) {
    if (statement.type === "ExportDefaultDeclaration" && name === "default") {
      const declaration = statement.declaration as ESTree.Node;
      if (declaration.type === "Identifier") {
        const local = findLocal(module, declaration.name) ?? findImported(module, declaration.name, settings, depth, seen);
        return local ? { ...local, anchors: [statement.start, ...local.anchors] } : null;
      }
      return { module, node: declaration, anchors: [statement.start] };
    }
    if (statement.type === "ExportNamedDeclaration") {
      const node = statement.declaration ? declared(statement.declaration as ESTree.Node, name) : null;
      if (node) return { module, node, anchors: [statement.start] };
      for (const specifier of statement.specifiers) {
        if (exportedName(specifier.exported) !== name) continue;
        const local = exportedName(specifier.local);
        if (statement.source) return follow(statement.source.value, local);
        return findLocal(module, local) ?? findImported(module, local, settings, depth, seen);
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

/** Follow `import { X } from "./x"` for the local name `X`. */
export function findImported(
  module: ParsedModule,
  local: string,
  settings: ResolveSettings,
  depth = 0,
  seen = new Set<string>(),
): Found | null {
  for (const statement of module.program.body) {
    if (statement.type !== "ImportDeclaration") continue;
    for (const specifier of statement.specifiers) {
      if (specifier.local.name !== local || specifier.type === "ImportNamespaceSpecifier") continue;
      const imported = specifier.type === "ImportDefaultSpecifier" ? "default" : exportedName(specifier.imported);
      const target = resolveImport(module.file, statement.source.value, settings);
      return target ? findExport(target, imported, settings, depth + 1, seen) : null;
    }
  }
  return null;
}

/** Declaration of a name used in `module`, declared locally or imported. */
export function findDeclaration(module: ParsedModule, local: string, settings: ResolveSettings): Found | null {
  return findLocal(module, local) ?? findImported(module, local, settings);
}

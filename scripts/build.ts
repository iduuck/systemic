// Builds the npm package into dist/, which is published as is (`npm publish ./dist`).
//
// The repo itself runs the TypeScript sources directly (Node strips the types), but Node refuses to do that
// for files under node_modules. So the package ships compiled JavaScript in dist/lib, and its configs/ point
// there instead of at src/. The root package.json stays private, so the raw sources can't be published by mistake.
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const dist = path.join(root, "dist");

rmSync(dist, { recursive: true, force: true });

execFileSync(path.join(root, "node_modules/.bin/tsc"), ["-p", "tsconfig.build.json"], { cwd: root, stdio: "inherit" });

// Configs: same presets, pointed at the compiled plugin.
const toLib = (text: string) => text.replace(/\.\.\/src\/([\w/-]+)\.ts/g, "../lib/$1.js");
mkdirSync(path.join(dist, "configs"));
for (const file of readdirSync(path.join(root, "configs"))) {
  const source = readFileSync(path.join(root, "configs", file), "utf8");
  const output = toLib(source);
  if (output.includes("../src/")) throw new Error(`configs/${file}: unresolved reference to src/`);
  writeFileSync(path.join(dist, "configs", file), output);
}

for (const file of ["README.md", "LICENSE"]) copyFileSync(path.join(root, file), path.join(dist, file));

const pkg = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"));
const published = {
  name: pkg.name,
  version: pkg.version,
  description: pkg.description,
  keywords: pkg.keywords,
  homepage: pkg.homepage,
  bugs: pkg.bugs,
  repository: pkg.repository,
  license: pkg.license,
  author: pkg.author,
  type: pkg.type,
  exports: {
    ".": { types: "./lib/index.d.ts", default: "./lib/index.js" },
    "./stylelint": { types: "./lib/stylelint/index.d.ts", default: "./lib/stylelint/index.js" },
    "./configs/*": "./configs/*",
    "./package.json": "./package.json",
  },
  files: ["lib", "configs"],
  engines: pkg.engines,
  dependencies: pkg.dependencies,
  peerDependencies: pkg.peerDependencies,
  peerDependenciesMeta: pkg.peerDependenciesMeta,
};
writeFileSync(path.join(dist, "package.json"), `${JSON.stringify(published, null, 2)}\n`);

console.log(`Built ${pkg.name}@${pkg.version} into dist/`);

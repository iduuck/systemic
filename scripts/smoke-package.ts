// Installs the built package (dist/, see scripts/build.ts) into a throwaway project the way a user would, and
// runs the real Oxlint and Stylelint CLIs through the published presets. Run `pnpm build` first.
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const dist = path.join(root, "dist");
if (!existsSync(path.join(dist, "package.json"))) throw new Error("dist/ is missing, run `pnpm build` first");

const project = mkdtempSync(path.join(tmpdir(), "systomic-smoke-"));
const run = (command: string, args: string[]) => spawnSync(command, args, { cwd: project, encoding: "utf8" });

try {
  execFileSync("npm", ["pack", dist, "--pack-destination", project], { stdio: "ignore" });
  const tarball = readdirSync(project).find((file) => file.endsWith(".tgz"));
  if (!tarball) throw new Error("npm pack produced no tarball");

  writeFileSync(path.join(project, "package.json"), JSON.stringify({ name: "smoke", private: true, type: "module" }));
  execFileSync("npm", ["install", "--no-audit", "--no-fund", `./${tarball}`, "oxlint", "stylelint"], { cwd: project, stdio: "ignore" });

  writeFileSync(
    path.join(project, ".oxlintrc.json"),
    JSON.stringify({ extends: ["./node_modules/systomic/configs/recommended.json", "./node_modules/systomic/configs/suggestions.json"] }),
  );
  writeFileSync(path.join(project, "stylelint.config.mjs"), `export default { extends: ["systomic/configs/stylelint.mjs"] };\n`);
  writeFileSync(path.join(project, "button.tsx"), `export const Button = () => <button className="focus:ring-2 h-screen">Save</button>;\n`);
  writeFileSync(path.join(project, "button.css"), `.button:focus { outline: 2px solid; }\n`);

  const checks = [
    { name: "oxlint", result: run("npx", ["oxlint", "button.tsx"]), expect: ["systomic(focus-visible)", "systomic(prefer-dvh)"] },
    { name: "stylelint", result: run("npx", ["stylelint", "button.css"]), expect: ["systomic/focus-visible"] },
  ];

  let failed = false;
  for (const { name, result, expect } of checks) {
    const output = `${result.stdout}${result.stderr}`;
    const missing = expect.filter((rule) => !output.includes(rule));
    if (missing.length > 0) {
      failed = true;
      console.error(`✗ ${name}: missing ${missing.join(", ")}\n${output}`);
    } else {
      console.log(`✓ ${name}: ${expect.join(", ")}`);
    }
  }
  if (failed) process.exitCode = 1;
} finally {
  rmSync(project, { recursive: true, force: true });
}

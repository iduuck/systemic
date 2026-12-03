// Publishes the current version to npm, unless it is already there. Run by the Release workflow
// (changesets/action) on every push to main that has no pending changesets.
//
// `changeset publish` can't do this: the root package is private (the package is published from dist/,
// see scripts/build.ts). So this script builds, smoke-tests and publishes dist/ itself, and reports the
// git tag through CHANGESETS_OUTPUT, so the action pushes `v<version>` and creates the GitHub release.
import { execFileSync, spawnSync } from "node:child_process";
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const { name, version } = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8")) as { name: string; version: string };
const output = process.env.CHANGESETS_OUTPUT;
if (output) writeFileSync(output, "");

const published = spawnSync("npm", ["view", `${name}@${version}`, "version"], { encoding: "utf8" });
if (published.status === 0 && published.stdout.trim() === version) {
  console.log(`${name}@${version} is already on npm, nothing to publish.`);
  process.exit(0);
}

const run = (command: string, args: string[], cwd = root) => execFileSync(command, args, { cwd, stdio: "inherit" });

run("pnpm", ["build"]);
run("pnpm", ["smoke:package"]);
// Prereleases (1.0.0-beta.0) go to `next`, so `npm install systomic` keeps getting the latest stable version.
const tag = version.includes("-") ? "next" : "latest";
// In GitHub Actions, npm authenticates through trusted publishing (OIDC) and adds provenance on its own.
run("npm", ["publish", "--access", "public", "--tag", tag], path.join(root, "dist"));

const gitTag = `v${version}`;
console.log(`New tag: ${gitTag}`);
if (output) appendFileSync(output, `${JSON.stringify({ type: "git-tag", tag: gitTag, packageName: name })}\n`);

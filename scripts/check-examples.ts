/**
 * Runs the real Oxlint and Stylelint CLIs on `examples/` and compares their diagnostics with the
 * `expect-next-line:` comments in the example files.
 *
 *   // expect-next-line: systomic/prefer-temporal
 *   {/* expect-next-line: systomic/component-overrides systomic/component-overrides *\/}
 *   /* expect-next-line: systomic/focus-visible *\/
 *
 * List a rule once per diagnostic you expect on the next line. Any diagnostic without a matching
 * comment fails, so files without comments (`valid.*`) must stay clean. Every rule also needs
 * an `examples/src/rules/<rule>/` folder with at least one expected diagnostic and a `valid.*` file.
 *
 * Usage: `node scripts/check-examples.ts` (exit code 1 on mismatch).
 */
import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import plugin from "../src/index.ts";
import stylelintPreset from "../configs/stylelint.mjs";

const root = path.resolve(import.meta.dirname, "..");
const examples = path.join(root, "examples");
const rulesDir = path.join(examples, "src/rules");
const EXPECT = /expect-next-line:\s*([^*}\n]+)/;
const SOURCE = /\.(tsx?|jsx?|css|scss)$/;

/** `file:line rule`, file relative to `examples/`, rule as `systomic/<name>`. */
type Diagnostic = string;

function filesIn(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const file = path.join(dir, name);
    if (name === "node_modules") return [];
    return statSync(file).isDirectory() ? filesIn(file) : SOURCE.test(name) ? [file] : [];
  });
}

const key = (file: string, line: number, rule: string): Diagnostic =>
  `${path.relative(examples, file).split(path.sep).join("/")}:${line} ${rule}`;

export function expectedDiagnostics(): Diagnostic[] {
  return filesIn(examples).flatMap((file) =>
    readFileSync(file, "utf8")
      .split("\n")
      .flatMap((text, index) => {
        const match = EXPECT.exec(text);
        if (!match) return [];
        return (match[1] as string).trim().split(/[\s,]+/).map((rule) => key(file, index + 2, rule));
      }),
  );
}

function oxlintDiagnostics(): Diagnostic[] {
  const result = spawnSync(
    path.join(root, "node_modules/.bin/oxlint"),
    ["-c", "examples/.oxlintrc.json", "examples", "--format", "json"],
    { cwd: root, encoding: "utf8" },
  );
  if (!result.stdout) throw new Error(`oxlint produced no output:\n${result.stderr}`);
  const { diagnostics } = JSON.parse(result.stdout) as {
    diagnostics: { code: string; filename: string; labels: { span: { line: number } }[] }[];
  };
  return diagnostics.map((d) =>
    // `systomic(rule)` → `systomic/rule`; other plugins keep their code.
    key(path.resolve(root, d.filename), d.labels[0]?.span.line ?? 0, d.code.replace(/^(\w[\w-]*)\((.+)\)$/, "$1/$2")),
  );
}

function stylelintDiagnostics(): Diagnostic[] {
  const result = spawnSync(
    path.join(root, "node_modules/.bin/stylelint"),
    ["--config", "examples/stylelint.config.mjs", "--formatter", "json", "examples/**/*.{css,scss}"],
    { cwd: root, encoding: "utf8" },
  );
  const output = result.stderr || result.stdout;
  if (!output.trim().startsWith("[")) throw new Error(`stylelint produced no JSON output:\n${output}`);
  const files = JSON.parse(output) as { source: string; warnings: { line: number; rule: string }[] }[];
  return files.flatMap((file) => file.warnings.map((w) => key(file.source, w.line, w.rule)));
}

/** Removes one occurrence of each item of `b` from `a`. */
function subtract(a: Diagnostic[], b: Diagnostic[]): Diagnostic[] {
  const rest = [...b];
  return a.filter((item) => {
    const index = rest.indexOf(item);
    if (index === -1) return true;
    rest.splice(index, 1);
    return false;
  });
}

export interface ExampleCheck {
  /** Reported by a linter but not expected. */
  unexpected: Diagnostic[];
  /** Expected but not reported. */
  missing: Diagnostic[];
  /** Rules without examples. */
  uncovered: string[];
}

export function checkExamples(): ExampleCheck {
  const expected = expectedDiagnostics();
  const actual = [...oxlintDiagnostics(), ...stylelintDiagnostics()];
  const oxlintRules = Object.keys(plugin.rules).map((name) => `systomic/${name}`);
  const stylelintRules = Object.keys(stylelintPreset.rules);
  const cssExpected = expected.filter((d) => /\.s?css:/.test(d));
  const uncovered: string[] = [];
  for (const rule of oxlintRules) {
    const folder = path.join(rulesDir, rule.slice("systomic/".length));
    const hasFolder = statSync(folder, { throwIfNoEntry: false })?.isDirectory() ?? false;
    if (!hasFolder) uncovered.push(`${rule}: no examples/src/rules/${path.basename(folder)}/ folder`);
    else if (!readdirSync(folder).some((name) => name.startsWith("valid."))) uncovered.push(`${rule}: no valid.* example`);
    if (!expected.some((d) => d.endsWith(` ${rule}`) && !/\.s?css:/.test(d))) uncovered.push(`${rule}: no expected diagnostic in a JS/TS example`);
  }
  for (const rule of stylelintRules) {
    if (!cssExpected.some((d) => d.endsWith(` ${rule}`))) uncovered.push(`${rule}: no expected diagnostic in a CSS example (Stylelint)`);
  }
  return { unexpected: subtract(actual, expected).sort(), missing: subtract(expected, actual).sort(), uncovered };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { unexpected, missing, uncovered } = checkExamples();
  const sections: [string, string[]][] = [
    ["Reported but not expected (add an expect-next-line comment or fix the rule)", unexpected],
    ["Expected but not reported", missing],
    ["Rules without examples", uncovered],
  ];
  let failed = false;
  for (const [title, items] of sections) {
    if (items.length === 0) continue;
    failed = true;
    console.error(`\n${title}:`);
    for (const item of items) console.error(`  ${item}`);
  }
  if (failed) process.exit(1);
  const count = expectedDiagnostics().length;
  console.log(`examples: ${count} expected diagnostics reported, valid examples clean`);
}

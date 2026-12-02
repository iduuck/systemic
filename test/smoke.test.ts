import { spawnSync } from "node:child_process";
import path from "node:path";
import { expect, it } from "vitest";

const root = path.resolve(import.meta.dirname, "..");

/** Runs the real oxlint CLI on `examples/` with the presets, so plugin loading and config wiring are covered too. */
it("reports the expected diagnostics through the oxlint CLI", () => {
  const result = spawnSync(
    path.join(root, "node_modules/.bin/oxlint"),
    ["-c", "examples/.oxlintrc.json", "examples", "--format", "json"],
    { cwd: root, encoding: "utf8" },
  );
  const { diagnostics } = JSON.parse(result.stdout) as {
    diagnostics: { code: string; severity: string; filename: string; labels: { span: { line: number; column: number } }[] }[];
  };
  const summary = diagnostics
    .map((d) => `${path.basename(d.filename)}:${d.labels[0]?.span.line}:${d.labels[0]?.span.column} ${d.severity} ${d.code}`)
    .sort();

  expect(summary).toEqual([
    "dates.ts:1:1 warning systemic(prefer-temporal-over-libraries)",
    "dates.ts:3:24 warning systemic(prefer-temporal)",
    "form.tsx:2:49 warning systemic(input-font-size)",
    "menu.tsx:6:7 error systemic(origin-aware-scale)",
    "menu.tsx:8:8 error systemic(no-conditional-overlay)",
    "page.tsx:10:7 warning systemic(tabular-nums)",
    "page.tsx:6:22 warning systemic(prefer-dvh)",
    "page.tsx:7:31 error systemic(component-overrides)",
    "page.tsx:7:40 error systemic(component-overrides)",
    "page.tsx:7:51 error systemic(component-overrides)",
    "page.tsx:7:51 error systemic(focus-visible)",
    "page.tsx:7:65 error systemic(component-overrides)",
    "page.tsx:8:10 warning systemic(animated-icon-swap)",
  ]);
});

/** Runs the real Stylelint CLI on `examples/` with the Stylelint preset. */
it("reports the expected diagnostics through the stylelint CLI", () => {
  const result = spawnSync(
    path.join(root, "node_modules/.bin/stylelint"),
    ["--config", "examples/stylelint.config.mjs", "--formatter", "json", "examples/**/*.css"],
    { cwd: root, encoding: "utf8" },
  );
  const files = JSON.parse(result.stderr || result.stdout) as { source: string; warnings: { line: number; rule: string; severity: string }[] }[];
  const summary = files.flatMap((file) =>
    file.warnings.map((w) => `${path.basename(file.source)}:${w.line} ${w.severity} ${w.rule}`),
  );
  expect(summary.sort()).toEqual([
    "menu.css:11 warning systemic/prefer-dvh",
    "menu.css:14 warning systemic/input-font-size",
    "menu.css:5 error systemic/origin-aware-scale",
    "menu.css:7 error systemic/focus-visible",
  ]);
});

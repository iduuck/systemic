import { expect, it } from "vitest";
import { checkExamples } from "../scripts/check-examples.ts";

/**
 * Runs the real Oxlint and Stylelint CLIs on `examples/` and compares them with the
 * `expect-next-line:` comments there (see scripts/check-examples.ts).
 */
it("reports exactly the expected diagnostics on examples/", () => {
  expect(checkExamples()).toEqual({ unexpected: [], missing: [], uncovered: [] });
});

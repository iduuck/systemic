import postcss from "postcss";
import { describe, expect, it } from "vitest";
import { indexSheet } from "../src/utils/css.ts";

describe("indexSheet", () => {
  it("keeps rules and `@utility` blocks in source order, so the later one wins", () => {
    const root = postcss.parse(["@utility tabular { font-variant-numeric: tabular-nums; }", ".tabular { font-variant-numeric: normal; }"].join("\n"));
    const sheet = indexSheet(root, "index.css");
    expect(sheet.byClass.get("tabular")?.map((rule) => rule.declarations[0]?.value)).toEqual(["tabular-nums", "normal"]);
  });
});

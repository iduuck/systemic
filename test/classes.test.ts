import { describe, expect, it } from "vitest";
import { formatClass, parseClass, splitClasses } from "../src/utils/classes.ts";

describe("parseClass", () => {
  it("splits variants from the utility", () => {
    expect(parseClass("md:hover:bg-primary")).toMatchObject({
      variants: ["md", "hover"],
      utility: "bg-primary",
      important: false,
      negative: false,
    });
  });

  it("keeps colons inside arbitrary values and variants", () => {
    expect(parseClass("[&:focus]:bg-[url(a:b)]")).toMatchObject({
      variants: ["[&:focus]"],
      utility: "bg-[url(a:b)]",
    });
  });

  it("detects important and negative modifiers", () => {
    expect(parseClass("md:-mt-2!")).toMatchObject({ utility: "mt-2", important: true, negative: true });
    expect(parseClass("!mt-2")).toMatchObject({ utility: "mt-2", important: true });
  });

  it("round-trips through formatClass", () => {
    for (const raw of ["md:hover:bg-primary", "-mt-2", "sm:-mx-4!", "p-2"]) {
      expect(formatClass(parseClass(raw))).toBe(raw);
    }
  });
});

describe("splitClasses", () => {
  it("returns classes with offsets", () => {
    expect(splitClasses("  p-2  focus:ring ").map(({ raw, offset }) => [raw, offset])).toEqual([
      ["p-2", 2],
      ["focus:ring", 7],
    ]);
  });
});

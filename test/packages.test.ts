import { describe, expect, it } from "vitest";
import { followsPackage, splitSpecifier } from "../src/utils/packages.ts";

describe("splitSpecifier", () => {
  it("splits scoped and unscoped packages", () => {
    expect(splitSpecifier("@acme/ui/components/button")).toEqual({ name: "@acme/ui", subpath: "./components/button" });
    expect(splitSpecifier("lucide-react")).toEqual({ name: "lucide-react", subpath: "." });
    expect(splitSpecifier("./button")).toBeNull();
    expect(splitSpecifier("node:fs")).toBeNull();
    expect(splitSpecifier("@acme")).toBeNull();
  });
});

describe("followsPackage", () => {
  it("follows everything without a list and matches globs otherwise", () => {
    expect(followsPackage("react", undefined)).toBe(true);
    expect(followsPackage("@acme/ui", ["@acme/*"])).toBe(true);
    expect(followsPackage("react", ["@acme/*"])).toBe(false);
  });
});

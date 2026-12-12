import { describe, expect, it } from "vitest";
import { maskCnic } from "../lib/ration-desk";

// This file only checks that the test tools work. Keep it.
// Put your own tests in new files, for example tests/01-families.test.ts

describe("Setup", () => {
  it("the test tools work", () => {
    expect(1 + 1).toBe(2);
  });

  it("the rules file can be found", () => {
    expect(typeof maskCnic).toBe("function");
  });
});

import { describe, it, expect } from "vitest";
import { checkPassword } from "./adminReset.js";

describe("checkPassword", () => {
  it("accepts a password the app itself would accept", () => {
    expect(checkPassword("Chartwiz2026")).toBeNull();
    expect(checkPassword("Harbour-Aug-8300")).toBeNull();
  });

  // Mirrors strongPassword in auth.schema.ts. A recovery tool that set a password the
  // app then refused would leave someone locked out holding a password that "works".
  it("rejects passwords the app would refuse", () => {
    expect(checkPassword("short1")).toMatch(/8 characters/);
    expect(checkPassword("abcdefghij")).toMatch(/number/);
    expect(checkPassword("12345678")).toMatch(/letter/);
  });

  it("counts length before anything else, so the message names the real problem", () => {
    expect(checkPassword("ab1")).toMatch(/8 characters/);
  });
});

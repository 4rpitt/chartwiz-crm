import { describe, it, expect } from "vitest";
import bcrypt from "bcryptjs";
import { normaliseCode, verifyRecoveryCode } from "./recoveryCode.js";
import { checkPassword } from "./adminReset.js";

// A throwaway code hashed here, so the install's real recovery code stays out of the repo.
const CODE = "ABCD-2345-EFGH-6789";
const HASH = bcrypt.hashSync(normaliseCode(CODE), 10);

describe("normaliseCode", () => {
  it("strips the dashes the code is printed with", () => {
    expect(normaliseCode("ABCD-2345-EFGH-6789")).toBe("ABCD2345EFGH6789");
  });

  it("accepts lower case, since nobody types a long code in capitals", () => {
    expect(normaliseCode("abcd-2345-efgh-6789")).toBe("ABCD2345EFGH6789");
  });

  it("survives spaces pasted or typed in by hand", () => {
    expect(normaliseCode("  ABCD 2345  EFGH 6789 ")).toBe("ABCD2345EFGH6789");
  });
});

describe("verifyRecoveryCode", () => {
  it("accepts the code exactly as printed", async () => {
    expect(await verifyRecoveryCode(CODE, HASH)).toBe(true);
  });

  it("accepts it however the owner happens to type it", async () => {
    expect(await verifyRecoveryCode("abcd2345efgh6789", HASH)).toBe(true);
    expect(await verifyRecoveryCode("ABCD 2345 EFGH 6789", HASH)).toBe(true);
  });

  it("rejects a code that is one character off", async () => {
    expect(await verifyRecoveryCode("ABCD-2345-EFGH-6788", HASH)).toBe(false);
  });

  it("rejects an empty code rather than treating it as a match", async () => {
    expect(await verifyRecoveryCode("", HASH)).toBe(false);
  });
});

describe("checkPassword", () => {
  it("accepts a password the app itself would accept", () => {
    expect(checkPassword("Chartwiz2026")).toBeNull();
  });

  // Mirrors strongPassword in auth.schema.ts — a password set by the recovery tool
  // must not be one the app later refuses.
  it("rejects passwords the app would refuse", () => {
    expect(checkPassword("short1")).toMatch(/8 characters/);
    expect(checkPassword("abcdefghij")).toMatch(/number/);
    expect(checkPassword("12345678")).toMatch(/letter/);
  });
});

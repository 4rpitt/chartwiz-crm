import { describe, it, expect } from "vitest";
import { generateLoginCode, isLoopbackAddress, checkTempPassword, CODE_TTL_MINUTES } from "./loginCode.js";

const NOW = new Date("2026-08-14T10:00:00Z");
const future = new Date(NOW.getTime() + 10 * 60 * 1000);
const past = new Date(NOW.getTime() - 1000);

describe("generateLoginCode", () => {
  it("is two groups of four, so it can be read off a screen", () => {
    expect(generateLoginCode()).toMatch(/^[A-Z0-9]{4}-[A-Z0-9]{4}$/);
  });

  // Short enough to retype from a console window, which is the job it has to do.
  it("is 9 characters including the dash", () => {
    expect(generateLoginCode()).toHaveLength(9);
  });

  it("never contains characters that get misread", () => {
    // 0/O and 1/I/L are the pairs people confuse when copying by hand.
    for (let i = 0; i < 200; i++) expect(generateLoginCode()).not.toMatch(/[01OIL]/);
  });

  it("does not repeat itself", () => {
    const seen = new Set(Array.from({ length: 200 }, generateLoginCode));
    expect(seen.size).toBe(200);
  });
});

describe("isLoopbackAddress", () => {
  it("accepts the machine itself", () => {
    expect(isLoopbackAddress("127.0.0.1")).toBe(true);
    expect(isLoopbackAddress("::1")).toBe(true);
  });

  // Express reports IPv4 callers this way on a dual-stack socket, which is how the
  // server listens. Missing this would refuse every code on the PC it is meant for.
  it("accepts the IPv4-mapped form Express actually reports", () => {
    expect(isLoopbackAddress("::ffff:127.0.0.1")).toBe(true);
  });

  it("rejects staff devices on the office Wi-Fi", () => {
    expect(isLoopbackAddress("192.168.1.7")).toBe(false);
    expect(isLoopbackAddress("::ffff:192.168.1.7")).toBe(false);
    expect(isLoopbackAddress(undefined)).toBe(false);
  });
});

/** An account whose password IS the live code — what Reset Password.bat leaves behind. */
const onCode = (until: Date) => ({
  passwordHash: "hash-of-the-code",
  tempPasswordUntil: until,
  tempPasswordHash: "hash-of-the-code",
});

describe("checkTempPassword", () => {
  it("leaves ordinary passwords alone", () => {
    // A normal account has no code, so where it signs in from is none of this rule's business.
    expect(checkTempPassword({ passwordHash: "h", tempPasswordUntil: null }, "192.168.1.7", NOW)).toBe("OK");
    expect(checkTempPassword({ passwordHash: "h" }, undefined, NOW)).toBe("OK");
  });

  it("allows a live code from the office PC", () => {
    expect(checkTempPassword(onCode(future), "::ffff:127.0.0.1", NOW)).toBe("OK");
  });

  it("refuses a live code from any other device", () => {
    expect(checkTempPassword(onCode(future), "192.168.1.7", NOW)).toBe("WRONG_MACHINE");
  });

  it("refuses an expired code even on the office PC", () => {
    expect(checkTempPassword(onCode(past), "127.0.0.1", NOW)).toBe("EXPIRED");
  });

  it("expires exactly at the deadline rather than lingering", () => {
    const deadline = new Date(NOW.getTime());
    expect(checkTempPassword(onCode(deadline), "127.0.0.1", new Date(NOW.getTime() + 1))).toBe("EXPIRED");
  });

  // The deadline belongs to the code. A password chosen afterwards is a real password,
  // and a leftover deadline must never be allowed to refuse it — that would lock the
  // owner out of his own account with his own correct password, from the office PC.
  it("ignores a stale deadline once the password is no longer the code", () => {
    const chosenAfterwards = {
      passwordHash: "hash-of-his-real-password",
      tempPasswordUntil: past,
      tempPasswordHash: "hash-of-the-code",
    };
    expect(checkTempPassword(chosenAfterwards, "127.0.0.1", NOW)).toBe("OK");
    // ...and from anywhere else too: it is an ordinary password now.
    expect(checkTempPassword(chosenAfterwards, "192.168.1.7", NOW)).toBe("OK");
  });

  it("still restricts a live code that has not been replaced", () => {
    // Same shape as above, but the stored password IS still the code.
    expect(checkTempPassword(onCode(future), "192.168.1.7", NOW)).toBe("WRONG_MACHINE");
  });

  // Codes issued before tempPasswordHash existed have no hash to compare against.
  // Falling back to the old behaviour is the conservative read: still restricted.
  it("falls back to the deadline alone when no code hash was recorded", () => {
    const legacy = { passwordHash: "hash-of-the-code", tempPasswordUntil: past };
    expect(checkTempPassword(legacy, "127.0.0.1", NOW)).toBe("EXPIRED");
  });

  it("issues codes that are usable for a sensible window", () => {
    expect(CODE_TTL_MINUTES).toBeGreaterThanOrEqual(10);
    expect(CODE_TTL_MINUTES).toBeLessThanOrEqual(60);
  });
});

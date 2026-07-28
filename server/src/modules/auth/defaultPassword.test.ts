import { describe, expect, it } from "vitest";
import { hashPassword } from "../../lib/password.js";
import { KNOWN_DEFAULT_PASSWORDS, usesDefaultPassword } from "./defaultPassword.js";

describe("usesDefaultPassword", () => {
  it("flags the password the seed creates the admin with", async () => {
    expect(await usesDefaultPassword(await hashPassword("admin123"))).toBe(true);
  });

  it("flags the password the demo staff accounts ship with", async () => {
    expect(await usesDefaultPassword(await hashPassword("password123"))).toBe(true);
  });

  it("flags the placeholder written into .env.example", async () => {
    expect(await usesDefaultPassword(await hashPassword("change-me-on-first-login"))).toBe(true);
  });

  it("flags every password on the known list", async () => {
    for (const candidate of KNOWN_DEFAULT_PASSWORDS) {
      expect(await usesDefaultPassword(await hashPassword(candidate))).toBe(true);
    }
  });

  it("leaves a genuine password alone", async () => {
    expect(await usesDefaultPassword(await hashPassword("Tr0ubadour-Vault-91"))).toBe(false);
  });

  it("does not flag a near-miss of a default", async () => {
    // Only exact matches count — "admin1234" is weak-looking but not a shipped default.
    expect(await usesDefaultPassword(await hashPassword("admin1234"))).toBe(false);
  });

  it("returns the same answer when asked twice (cached path)", async () => {
    const hash = await hashPassword("admin123");
    expect(await usesDefaultPassword(hash)).toBe(true);
    expect(await usesDefaultPassword(hash)).toBe(true);
  });

  it("re-evaluates a different hash of the same password", async () => {
    // bcrypt salts each hash, so two hashes of one password differ and are cached apart.
    const a = await hashPassword("admin123");
    const b = await hashPassword("admin123");
    expect(a).not.toBe(b);
    expect(await usesDefaultPassword(a)).toBe(true);
    expect(await usesDefaultPassword(b)).toBe(true);
  });
});

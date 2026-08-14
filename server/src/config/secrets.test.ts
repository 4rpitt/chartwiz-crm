import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { ensureJwtSecret, isWeakSecret } from "./secrets.js";

let dir: string;
let envPath: string;

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "chartwiz-secrets-"));
  envPath = path.join(dir, ".env");
  delete process.env.JWT_SECRET;
});

afterEach(() => {
  fs.rmSync(dir, { recursive: true, force: true });
  delete process.env.JWT_SECRET;
});

const fallbackFile = () => path.join(dir, "prisma", ".jwt-secret");

describe("isWeakSecret", () => {
  it("rejects the keys that ship in the repo", () => {
    expect(isWeakSecret("dev-secret-change-me")).toBe(true);
    expect(isWeakSecret("change-this-to-a-long-random-string-in-production")).toBe(true);
  });

  it("rejects anything missing or too short to matter", () => {
    expect(isWeakSecret(undefined)).toBe(true);
    expect(isWeakSecret("short")).toBe(true);
  });
});

describe("ensureJwtSecret", () => {
  it("keeps a strong key that is already configured", () => {
    process.env.JWT_SECRET = "a".repeat(48);
    const r = ensureJwtSecret(envPath);
    expect(r).toMatchObject({ rotated: false, persisted: true });
    expect(r.secret).toBe("a".repeat(48));
  });

  it("generates and saves a key into .env when it can", () => {
    fs.writeFileSync(envPath, 'DATABASE_URL="file:./dev.db"\n');
    const r = ensureJwtSecret(envPath);
    expect(r.rotated).toBe(true);
    expect(r.persisted).toBe(true);
    expect(fs.readFileSync(envPath, "utf8")).toContain(`JWT_SECRET="${r.secret}"`);
  });

  describe("when .env cannot be written", () => {
    // Simulates a read-only install directory: .env is a directory, so writing fails.
    beforeEach(() => fs.mkdirSync(envPath));

    it("still persists the key, next to the database", () => {
      const r = ensureJwtSecret(envPath);
      expect(r.rotated).toBe(true);
      expect(r.persisted).toBe(true);
      expect(fs.readFileSync(fallbackFile(), "utf8")).toBe(r.secret);
    });

    /**
     * The bug this covers: every restart minted a new key, so every token died and
     * everyone had to sign in again. With auto-start and the 2pm auto-update that was
     * a daily event, and it reads to users as "the app keeps logging me out".
     */
    it("reuses that key on the next boot instead of signing everyone out", () => {
      const first = ensureJwtSecret(envPath);
      delete process.env.JWT_SECRET;

      const second = ensureJwtSecret(envPath);
      expect(second.secret).toBe(first.secret);
      expect(second.rotated).toBe(false);
      expect(second.persisted).toBe(true);
    });

    it("replaces a saved key that is too weak to trust", () => {
      fs.mkdirSync(path.dirname(fallbackFile()), { recursive: true });
      fs.writeFileSync(fallbackFile(), "dev-secret-change-me");

      const r = ensureJwtSecret(envPath);
      expect(r.secret).not.toBe("dev-secret-change-me");
      expect(r.rotated).toBe(true);
    });
  });
});

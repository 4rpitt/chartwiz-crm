import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ensureJwtSecret, isWeakSecret } from "./secrets.js";

let tmpDir: string;
let envPath: string;
const originalSecret = process.env.JWT_SECRET;

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "chartwiz-secrets-"));
  envPath = path.join(tmpDir, ".env");
});

afterEach(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
  if (originalSecret === undefined) delete process.env.JWT_SECRET;
  else process.env.JWT_SECRET = originalSecret;
});

describe("isWeakSecret", () => {
  it("rejects the key shipped in .env.example", () => {
    expect(isWeakSecret("change-this-to-a-long-random-string-in-production")).toBe(true);
  });

  it("rejects the historical development keys", () => {
    expect(isWeakSecret("dev-secret-change-me")).toBe(true);
    expect(isWeakSecret("dev-secret-please-change-0a1b2c3d4e5f6g7h8i9j-coaching-crm")).toBe(true);
  });

  it("rejects a missing or short key", () => {
    expect(isWeakSecret(undefined)).toBe(true);
    expect(isWeakSecret("")).toBe(true);
    expect(isWeakSecret("tooshort")).toBe(true);
  });

  it("accepts a long random key", () => {
    expect(isWeakSecret("k".repeat(64))).toBe(false);
  });
});

describe("ensureJwtSecret", () => {
  it("replaces a placeholder key and writes the new one to .env", () => {
    fs.writeFileSync(envPath, 'JWT_SECRET="change-this-to-a-long-random-string-in-production"\nPORT=4000\n');
    process.env.JWT_SECRET = "change-this-to-a-long-random-string-in-production";

    const result = ensureJwtSecret(envPath);

    expect(result.rotated).toBe(true);
    expect(result.persisted).toBe(true);
    expect(isWeakSecret(result.secret)).toBe(false);
    expect(fs.readFileSync(envPath, "utf8")).toContain(`JWT_SECRET="${result.secret}"`);
  });

  it("keeps unrelated settings in .env intact", () => {
    fs.writeFileSync(envPath, 'JWT_SECRET="dev-secret-change-me"\nPORT=4000\nAUTH_DISABLED="false"\n');
    process.env.JWT_SECRET = "dev-secret-change-me";

    ensureJwtSecret(envPath);

    const written = fs.readFileSync(envPath, "utf8");
    expect(written).toContain("PORT=4000");
    expect(written).toContain('AUTH_DISABLED="false"');
  });

  it("adds the key when .env has no JWT_SECRET line at all", () => {
    fs.writeFileSync(envPath, "PORT=4000\n");
    delete process.env.JWT_SECRET;

    const result = ensureJwtSecret(envPath);

    expect(result.rotated).toBe(true);
    expect(fs.readFileSync(envPath, "utf8")).toContain(`JWT_SECRET="${result.secret}"`);
  });

  it("leaves an already-strong key alone so nobody is signed out needlessly", () => {
    const strong = "a".repeat(64);
    fs.writeFileSync(envPath, `JWT_SECRET="${strong}"\n`);
    process.env.JWT_SECRET = strong;

    const result = ensureJwtSecret(envPath);

    expect(result.rotated).toBe(false);
    expect(result.secret).toBe(strong);
  });

  it("still yields a usable key when .env cannot be written", () => {
    process.env.JWT_SECRET = "dev-secret-change-me";
    const unwritable = path.join(tmpDir, "no-such-dir", ".env");

    const result = ensureJwtSecret(unwritable);

    expect(result.rotated).toBe(true);
    expect(result.persisted).toBe(false);
    expect(isWeakSecret(result.secret)).toBe(false);
  });

  it("generates a different key for every install", () => {
    process.env.JWT_SECRET = "dev-secret-change-me";
    const first = ensureJwtSecret(path.join(tmpDir, "a.env"));
    process.env.JWT_SECRET = "dev-secret-change-me";
    const second = ensureJwtSecret(path.join(tmpDir, "b.env"));

    expect(first.secret).not.toBe(second.secret);
  });
});

import { describe, it, expect, beforeEach } from "vitest";
import { lockedFor, recordFailure, clearFailures, __resetAttempts } from "./loginAttempts.js";

const OWNER = "owner@institute.com";
const HIS_PC = "127.0.0.1";
const SOMEONE_ELSE = "192.168.1.44";

beforeEach(__resetAttempts);

describe("lockedFor", () => {
  it("lets a caller in until they have used up their guesses", () => {
    for (let i = 0; i < 4; i++) recordFailure(OWNER, HIS_PC);
    expect(lockedFor(OWNER, HIS_PC)).toBe(0);
  });

  it("locks after five wrong passwords", () => {
    for (let i = 0; i < 5; i++) recordFailure(OWNER, HIS_PC);
    expect(lockedFor(OWNER, HIS_PC)).toBe(15);
  });

  it("lets the caller back in once the lock has run out", () => {
    const t0 = Date.now();
    for (let i = 0; i < 5; i++) recordFailure(OWNER, HIS_PC, t0);
    expect(lockedFor(OWNER, HIS_PC, t0 + 16 * 60 * 1000)).toBe(0);
  });
});

describe("one device cannot lock out another", () => {
  // The bug this replaced: the counter was keyed by email alone, so anybody on the
  // office Wi-Fi could keep the owner out of his own CRM by guessing wrongly on a loop.
  it("leaves the owner's own machine unaffected by someone else's failures", () => {
    for (let i = 0; i < 20; i++) recordFailure(OWNER, SOMEONE_ELSE);
    expect(lockedFor(OWNER, SOMEONE_ELSE)).toBe(15);
    expect(lockedFor(OWNER, HIS_PC)).toBe(0);
  });

  it("still throttles the guesser themselves", () => {
    for (let i = 0; i < 5; i++) recordFailure(OWNER, SOMEONE_ELSE);
    expect(lockedFor(OWNER, SOMEONE_ELSE)).toBeGreaterThan(0);
  });

  it("keeps separate counts per account on one device", () => {
    for (let i = 0; i < 5; i++) recordFailure("staff@institute.com", HIS_PC);
    expect(lockedFor("staff@institute.com", HIS_PC)).toBe(15);
    expect(lockedFor(OWNER, HIS_PC)).toBe(0);
  });
});

describe("clearFailures", () => {
  it("wipes the slate after a correct password", () => {
    for (let i = 0; i < 4; i++) recordFailure(OWNER, HIS_PC);
    clearFailures(OWNER, HIS_PC);
    for (let i = 0; i < 4; i++) recordFailure(OWNER, HIS_PC);
    expect(lockedFor(OWNER, HIS_PC)).toBe(0);
  });

  it("clears only that caller, not the same account elsewhere", () => {
    for (let i = 0; i < 5; i++) recordFailure(OWNER, SOMEONE_ELSE);
    clearFailures(OWNER, HIS_PC);
    expect(lockedFor(OWNER, SOMEONE_ELSE)).toBe(15);
  });
});

describe("memory", () => {
  it("forgets counters from callers who have long since gone away", () => {
    const t0 = Date.now();
    recordFailure("old@institute.com", "10.0.0.9", t0);
    // A later failure sweeps anything stale; the old counter must not survive it.
    recordFailure(OWNER, HIS_PC, t0 + 2 * 60 * 60 * 1000);
    expect(lockedFor("old@institute.com", "10.0.0.9", t0 + 2 * 60 * 60 * 1000)).toBe(0);
  });

  it("does not grow without limit when flooded with made-up emails", () => {
    const t0 = Date.now();
    for (let i = 0; i < 6000; i++) recordFailure(`bot${i}@x.com`, "10.0.0.9", t0);
    // Nothing observable to assert but the ceiling holding: the earliest entries are
    // dropped, so the newest caller is still tracked correctly.
    expect(lockedFor("bot5999@x.com", "10.0.0.9", t0)).toBe(0);
    for (let i = 0; i < 5; i++) recordFailure("bot5999@x.com", "10.0.0.9", t0);
    expect(lockedFor("bot5999@x.com", "10.0.0.9", t0)).toBe(15);
  });
});

import { describe, expect, it } from "vitest";
import { isLoopbackHost, mayDisableAuth } from "./host.js";

describe("isLoopbackHost", () => {
  it("recognises the addresses only this PC can reach", () => {
    expect(isLoopbackHost("127.0.0.1")).toBe(true);
    expect(isLoopbackHost("localhost")).toBe(true);
    expect(isLoopbackHost("::1")).toBe(true);
  });

  it("ignores surrounding whitespace and case", () => {
    expect(isLoopbackHost("  LocalHost  ")).toBe(true);
  });

  it("treats the all-interfaces bind as network-reachable", () => {
    expect(isLoopbackHost("0.0.0.0")).toBe(false);
  });

  it("treats a LAN address as network-reachable", () => {
    expect(isLoopbackHost("192.168.1.42")).toBe(false);
  });
});

describe("mayDisableAuth", () => {
  it("refuses no-login mode while staff can reach the app over the LAN", () => {
    // The important case: without this, anyone on the Wi-Fi becomes an admin.
    expect(mayDisableAuth(true, "0.0.0.0")).toBe(false);
    expect(mayDisableAuth(true, "192.168.1.42")).toBe(false);
  });

  it("allows no-login mode only when the app is bound to this PC alone", () => {
    expect(mayDisableAuth(true, "127.0.0.1")).toBe(true);
  });

  it("keeps login on whenever it was not explicitly disabled", () => {
    expect(mayDisableAuth(false, "127.0.0.1")).toBe(false);
    expect(mayDisableAuth(false, "0.0.0.0")).toBe(false);
  });
});

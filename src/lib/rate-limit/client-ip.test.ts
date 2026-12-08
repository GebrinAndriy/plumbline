import { describe, expect, it } from "vitest";
import { UNKNOWN_CLIENT, clientIpFrom, proxyTrust } from "./client-ip";

const forwarded = (value: string) => new Headers({ "x-forwarded-for": value });

describe("proxyTrust", () => {
  it("reads the setting, and detects Vercel when it is not set", () => {
    expect(proxyTrust({ TRUSTED_PROXY: " Vercel " })).toEqual({ kind: "vercel" });
    expect(proxyTrust({ TRUSTED_PROXY: "2" })).toEqual({ kind: "hops", count: 2 });
    expect(proxyTrust({ TRUSTED_PROXY: "none", VERCEL: "1" })).toEqual({ kind: "none" });
    expect(proxyTrust({ VERCEL_ENV: "production" })).toEqual({ kind: "vercel" });
  });

  it("trusts no header on an unknown host in development and tests", () => {
    expect(proxyTrust({})).toEqual({ kind: "none" });
    expect(proxyTrust({ NODE_ENV: "development" })).toEqual({ kind: "none" });
  });

  it("refuses a production server outside Vercel that does not say who sets the header", () => {
    expect(() => proxyTrust({ NODE_ENV: "production" })).toThrow("Set TRUSTED_PROXY");
    expect(proxyTrust({ NODE_ENV: "production", VERCEL: "1" })).toEqual({ kind: "vercel" });
    expect(proxyTrust({ NODE_ENV: "production", TRUSTED_PROXY: "none" })).toEqual({ kind: "none" });
  });

  it.each(["0", "1.5", "11", "nginx"])("refuses %s instead of guessing", (value) => {
    expect(() => proxyTrust({ TRUSTED_PROXY: value })).toThrow("TRUSTED_PROXY");
  });
});

describe("clientIpFrom", () => {
  it("takes the address Vercel put first", () => {
    expect(clientIpFrom(forwarded("203.0.113.7"), { kind: "vercel" })).toBe("203.0.113.7");
  });

  it("behind our own proxies, ignores the addresses a client typed in front", () => {
    // The client sent "1.1.1.1"; our proxy appended the address it really saw.
    expect(clientIpFrom(forwarded("1.1.1.1, 203.0.113.7"), { kind: "hops", count: 1 })).toBe("203.0.113.7");
    expect(clientIpFrom(forwarded("1.1.1.1, 203.0.113.7, 10.0.0.2"), { kind: "hops", count: 2 })).toBe("203.0.113.7");
  });

  it("puts a request without a trusted address under one shared key", () => {
    expect(clientIpFrom(forwarded("203.0.113.7"), { kind: "none" })).toBe(UNKNOWN_CLIENT);
    expect(clientIpFrom(forwarded("203.0.113.7"), { kind: "hops", count: 2 })).toBe(UNKNOWN_CLIENT);
    expect(clientIpFrom(new Headers({ "x-real-ip": "203.0.113.8" }), { kind: "vercel" })).toBe(UNKNOWN_CLIENT);
  });
});

import { describe, expect, it } from "vitest";
import { RATE_LIMITS } from "../rate-limit/rate-limit";
import { TRUSTED_DEVICE_TTL_MS, signInCounter, trustedDeviceExpiry } from "./trusted-device";

const now = new Date("2026-12-08T12:00:00Z");
const later = new Date("2027-01-08T12:00:00Z");
const email = "owner@example.com";

describe("signInCounter", () => {
  it("counts a browser the account trusts on its own, away from the counter strangers can fill", () => {
    const presented = { tokenHash: "device-hash", device: { userId: "owner", expiresAt: later } };

    expect(signInCounter(email, "owner", presented, now)).toEqual({ policy: RATE_LIMITS.signInByDevice, subject: "device-hash" });
  });

  it("counts every other attempt against the email", () => {
    const byEmail = { policy: RATE_LIMITS.signInByEmail, subject: email };
    const device = (userId: string, expiresAt: Date) => ({ tokenHash: "device-hash", device: { userId, expiresAt } });

    expect(signInCounter(email, "owner", null, now)).toEqual(byEmail);
    expect(signInCounter(email, "owner", { tokenHash: "unknown-hash", device: null }, now)).toEqual(byEmail);
    expect(signInCounter(email, "owner", device("someone-else", later), now)).toEqual(byEmail);
    expect(signInCounter(email, null, device("owner", later), now)).toEqual(byEmail);
    expect(signInCounter(email, "owner", device("owner", now), now)).toEqual(byEmail);
  });
});

describe("trustedDeviceExpiry", () => {
  it("trusts a browser for 180 days from its latest sign-in", () => {
    expect(trustedDeviceExpiry(now).getTime() - now.getTime()).toBe(TRUSTED_DEVICE_TTL_MS);
    expect(TRUSTED_DEVICE_TTL_MS).toBe(180 * 24 * 60 * 60 * 1000);
  });
});

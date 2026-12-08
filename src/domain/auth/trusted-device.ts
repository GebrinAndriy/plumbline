import { RATE_LIMITS, type RateLimitPolicy } from "../rate-limit/rate-limit";

export type TrustedDevice = { userId: string; expiresAt: Date };

export interface TrustedDeviceRepository {
  create(tokenHash: string, device: TrustedDevice): Promise<void>;
  find(tokenHash: string): Promise<TrustedDevice | null>;
  delete(tokenHash: string): Promise<void>;
  deleteExpired(now: Date): Promise<number>;
}

export const TRUSTED_DEVICE_TTL_MS = 180 * 24 * 60 * 60 * 1000;

export function trustedDeviceExpiry(now: Date): Date {
  return new Date(now.getTime() + TRUSTED_DEVICE_TTL_MS);
}

export type SignInCounter = { policy: RateLimitPolicy; subject: string };

type DeviceOnRequest = { tokenHash: string; device: TrustedDevice | null };

// A stranger's failed guesses fill the per-email counter, which then blocks only browsers the owner has
// never signed in from; a browser the account already trusts counts its attempts on its own.
export function signInCounter(
  email: string,
  accountId: string | null,
  presented: DeviceOnRequest | null,
  now: Date,
): SignInCounter {
  const device = presented?.device;
  const trusted = device && accountId !== null && device.userId === accountId && device.expiresAt.getTime() > now.getTime();
  return trusted
    ? { policy: RATE_LIMITS.signInByDevice, subject: presented!.tokenHash }
    : { policy: RATE_LIMITS.signInByEmail, subject: email };
}

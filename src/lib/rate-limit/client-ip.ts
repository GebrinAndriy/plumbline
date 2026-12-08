// Which forwarding headers are set by our own infrastructure. Any other copy of them could come from the
// client, and trusting it would let one person look like endless new visitors to the rate limiter.
export type ProxyTrust = { kind: "vercel" } | { kind: "hops"; count: number } | { kind: "none" };

const MAX_HOPS = 10;

// TRUSTED_PROXY: "vercel", a number of proxies in front of the app, or "none". Without it, Vercel is
// detected from its own environment; a production server anywhere else must say which one it is.
export function proxyTrust(env: Partial<Record<string, string>>): ProxyTrust {
  const setting = env.TRUSTED_PROXY?.trim().toLowerCase();
  if (!setting) {
    if (env.VERCEL || env.VERCEL_ENV || env.VERCEL_REGION) return { kind: "vercel" };
    // Guessing "none" here would put every visitor under one limit, so one person could block the request form.
    if (env.NODE_ENV === "production") {
      throw new Error("Set TRUSTED_PROXY outside Vercel: the number of proxies in front of the app, or \"none\"");
    }
    return { kind: "none" };
  }
  if (setting === "vercel") return { kind: "vercel" };
  if (setting === "none") return { kind: "none" };
  const count = Number(setting);
  if (Number.isInteger(count) && count >= 1 && count <= MAX_HOPS) return { kind: "hops", count };
  throw new Error(`TRUSTED_PROXY must be "vercel", "none" or a number of proxies from 1 to ${MAX_HOPS}`);
}

// Requests with no address we can trust share one key, so the limit gets stricter, never bypassable.
export const UNKNOWN_CLIENT = "unknown";

export function clientIpFrom(headers: Headers, trust: ProxyTrust): string {
  const forwarded = (headers.get("x-forwarded-for") ?? "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
  switch (trust.kind) {
    // Vercel replaces x-forwarded-for with the address it saw and drops what the client sent.
    case "vercel":
      return forwarded[0] ?? UNKNOWN_CLIENT;
    // Each trusted proxy appends the address it saw, so the client is the count-th entry from the right;
    // everything further left could have been typed by the client.
    case "hops":
      return forwarded[forwarded.length - trust.count] ?? UNKNOWN_CLIENT;
    case "none":
      return UNKNOWN_CLIENT;
  }
}

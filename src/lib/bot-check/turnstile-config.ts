// The hidden input Turnstile adds to the form it is rendered in.
export const TURNSTILE_RESPONSE_FIELD = "cf-turnstile-response";

// Without keys the check is off, which suits development and tests; a production server refuses to start.
export function requireTurnstileKeys(env: Partial<Record<string, string>>): void {
  if (env.NODE_ENV !== "production") return;
  if (!env.TURNSTILE_SECRET_KEY || !env.NEXT_PUBLIC_TURNSTILE_SITE_KEY) {
    throw new Error("Set TURNSTILE_SECRET_KEY and NEXT_PUBLIC_TURNSTILE_SITE_KEY: the request form needs its bot check");
  }
}

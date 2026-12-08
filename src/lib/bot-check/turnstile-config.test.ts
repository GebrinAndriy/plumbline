import { describe, expect, it } from "vitest";
import { requireTurnstileKeys } from "./turnstile-config";

describe("requireTurnstileKeys", () => {
  it("refuses a production server without both keys", () => {
    expect(() => requireTurnstileKeys({ NODE_ENV: "production" })).toThrow("TURNSTILE_SECRET_KEY");
    expect(() => requireTurnstileKeys({ NODE_ENV: "production", TURNSTILE_SECRET_KEY: "s" })).toThrow();
    expect(() => requireTurnstileKeys({ NODE_ENV: "production", TURNSTILE_SECRET_KEY: "s", NEXT_PUBLIC_TURNSTILE_SITE_KEY: "k" })).not.toThrow();
  });

  it("lets development and tests run without keys", () => {
    expect(() => requireTurnstileKeys({ NODE_ENV: "development" })).not.toThrow();
    expect(() => requireTurnstileKeys({})).not.toThrow();
  });
});

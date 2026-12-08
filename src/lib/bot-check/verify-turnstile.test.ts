import { describe, expect, it } from "vitest";
import { verifyTurnstile } from "./verify-turnstile";

function answering(status: number, body: unknown) {
  const calls: { url: string; body: URLSearchParams }[] = [];
  const fetchImpl = (async (url: string, init: RequestInit) => {
    calls.push({ url, body: init.body as URLSearchParams });
    return new Response(JSON.stringify(body), { status });
  }) as unknown as typeof fetch;
  return { calls, fetchImpl };
}

describe("verifyTurnstile", () => {
  it("asks Cloudflare about the token with the secret and passes a confirmed one", async () => {
    const { calls, fetchImpl } = answering(200, { success: true });

    expect(await verifyTurnstile("token", "secret", fetchImpl)).toBe(true);
    expect(calls[0].url).toBe("https://challenges.cloudflare.com/turnstile/v0/siteverify");
    expect(Object.fromEntries(calls[0].body)).toEqual({ secret: "secret", response: "token" });
  });

  it("refuses a missing token without asking", async () => {
    const { calls, fetchImpl } = answering(200, { success: true });

    expect(await verifyTurnstile(null, "secret", fetchImpl)).toBe(false);
    expect(await verifyTurnstile("", "secret", fetchImpl)).toBe(false);
    expect(calls).toEqual([]);
  });

  it.each([
    ["a rejected token", 200, { success: false, "error-codes": ["timeout-or-duplicate"] }],
    ["an error status", 500, { success: true }],
    ["an unexpected answer", 200, { ok: true }],
  ])("refuses %s", async (_case, status, body) => {
    expect(await verifyTurnstile("token", "secret", answering(status, body).fetchImpl)).toBe(false);
  });

  it("refuses when Cloudflare cannot be reached", async () => {
    const fetchImpl = (async () => {
      throw new Error("network down");
    }) as unknown as typeof fetch;

    expect(await verifyTurnstile("token", "secret", fetchImpl)).toBe(false);
  });
});

import { z } from "zod";

const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

const verdictSchema = z.object({ success: z.boolean() });

// Fails closed: a missing, reused or expired token, an error from Cloudflare or a timeout all count as a bot.
export async function verifyTurnstile(token: string | null, secret: string, fetchImpl: typeof fetch = fetch): Promise<boolean> {
  if (!token) return false;
  try {
    const response = await fetchImpl(VERIFY_URL, {
      method: "POST",
      body: new URLSearchParams({ secret, response: token }),
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return false;
    const verdict = verdictSchema.safeParse(await response.json());
    return verdict.success && verdict.data.success;
  } catch (error) {
    console.error("Turnstile check failed:", error instanceof Error ? error.message : error);
    return false;
  }
}

import { requireTurnstileKeys } from "@/lib/bot-check/turnstile-config";
import { proxyTrust } from "@/lib/rate-limit/client-ip";

// Checked before the server takes requests, so a missing setting stops the deploy instead of the first sign-in.
export function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  proxyTrust(process.env);
  requireTurnstileKeys(process.env);
}

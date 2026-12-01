import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { getRepositories } from "@/db/get-repositories";
import { consumeRateLimit, type RateLimitPolicy, type RateLimitResult } from "@/domain/rate-limit/rate-limit";
import { clientIpFrom, proxyTrust, type ProxyTrust } from "./client-ip";

// Subjects are hashed so the table does not keep raw IPs or every email someone tried.
const hashSubject = (subject: string) => createHash("sha256").update(subject).digest("hex");

export async function limitBySubject(policy: RateLimitPolicy, subject: string): Promise<RateLimitResult> {
  return consumeRateLimit(getRepositories().rateLimits, policy, hashSubject(subject), new Date());
}

let trust: ProxyTrust | undefined;

// Read once per server process; a wrong TRUSTED_PROXY fails the first limited request loudly.
function currentTrust(): ProxyTrust {
  if (trust) return trust;
  trust = proxyTrust(process.env);
  if (trust.kind === "none" && process.env.NODE_ENV === "production") {
    console.warn("TRUSTED_PROXY is not set and this is not Vercel: every visitor shares one rate limit. See .env.example.");
  }
  return trust;
}

export async function limitByIp(policy: RateLimitPolicy): Promise<RateLimitResult> {
  return limitBySubject(policy, clientIpFrom(await headers(), currentTrust()));
}

import type { EmailChangeRepository } from "../auth/email-change";
import type { PasswordResetRepository } from "../auth/password-reset";
import type { SessionRepository } from "../auth/session";
import type { PendingSignUpRepository } from "../auth/sign-up";
import type { TrustedDeviceRepository } from "../auth/trusted-device";
import { leadRetentionCutoff, type LeadRepository } from "../leads/lead";
import { RATE_LIMITS, type RateLimitStore } from "../rate-limit/rate-limit";
import type { TelegramLinkRepository } from "../telegram/telegram-link";

type PurgeDeps = {
  sessions: Pick<SessionRepository, "deleteExpired">;
  trustedDevices: Pick<TrustedDeviceRepository, "deleteExpired">;
  passwordResets: Pick<PasswordResetRepository, "deleteExpired">;
  pendingSignUps: Pick<PendingSignUpRepository, "deleteExpired">;
  emailChanges: Pick<EmailChangeRepository, "deleteExpired">;
  telegramLinks: Pick<TelegramLinkRepository, "deleteExpired">;
  rateLimits: Pick<RateLimitStore, "deleteWindowsStartedBefore">;
  leads: Pick<LeadRepository, "deleteInactiveBefore">;
};

export type PurgeReport = {
  sessions: number;
  trustedDevices: number;
  passwordResets: number;
  pendingSignUps: number;
  emailChanges: number;
  telegramLinks: number;
  rateLimits: number;
  leads: number;
};

// A row's policy is not stored, so it is kept until even the longest window has ended.
export const RATE_LIMIT_RETENTION_MS = Math.max(
  ...Object.values(RATE_LIMITS).map((policy) => policy.windowMs),
);

export async function purgeExpired(deps: PurgeDeps, now: Date): Promise<PurgeReport> {
  return {
    sessions: await deps.sessions.deleteExpired(now),
    trustedDevices: await deps.trustedDevices.deleteExpired(now),
    passwordResets: await deps.passwordResets.deleteExpired(now),
    pendingSignUps: await deps.pendingSignUps.deleteExpired(now),
    emailChanges: await deps.emailChanges.deleteExpired(now),
    telegramLinks: await deps.telegramLinks.deleteExpired(now),
    rateLimits: await deps.rateLimits.deleteWindowsStartedBefore(
      new Date(now.getTime() - RATE_LIMIT_RETENTION_MS),
    ),
    leads: await deps.leads.deleteInactiveBefore(leadRetentionCutoff(now)),
  };
}

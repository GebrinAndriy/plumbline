import "server-only";
import { getDb } from "./client";
import { createDrizzleAccountRepository } from "./repositories/drizzle-account-repository";
import { createDrizzleCatalogRepository } from "./repositories/drizzle-catalog-repository";
import { createDrizzleEmailChangeRepository } from "./repositories/drizzle-email-change-repository";
import { createDrizzleLeadRepository } from "./repositories/drizzle-lead-repository";
import { createDrizzlePasswordResetRepository } from "./repositories/drizzle-password-reset-repository";
import { createDrizzlePendingSignUpRepository } from "./repositories/drizzle-pending-sign-up-repository";
import { createDrizzleRateLimitStore } from "./repositories/drizzle-rate-limit-store";
import { createDrizzleSessionRepository } from "./repositories/drizzle-session-repository";
import { createDrizzleTelegramLinkRepository } from "./repositories/drizzle-telegram-link-repository";
import { createDrizzleTrustedDeviceRepository } from "./repositories/drizzle-trusted-device-repository";

export function getRepositories() {
  const db = getDb();
  return {
    accounts: createDrizzleAccountRepository(db),
    catalog: createDrizzleCatalogRepository(db),
    emailChanges: createDrizzleEmailChangeRepository(db),
    leads: createDrizzleLeadRepository(db),
    passwordResets: createDrizzlePasswordResetRepository(db),
    pendingSignUps: createDrizzlePendingSignUpRepository(db),
    rateLimits: createDrizzleRateLimitStore(db),
    sessions: createDrizzleSessionRepository(db),
    telegramLinks: createDrizzleTelegramLinkRepository(db),
    trustedDevices: createDrizzleTrustedDeviceRepository(db),
  };
}

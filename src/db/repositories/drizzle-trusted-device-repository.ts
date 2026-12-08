import { eq, lte } from "drizzle-orm";
import type { TrustedDeviceRepository } from "@/domain/auth/trusted-device";
import type { Database } from "../database";
import { trustedDevices } from "../schema";

export function createDrizzleTrustedDeviceRepository(db: Database): TrustedDeviceRepository {
  return {
    async create(tokenHash, { userId, expiresAt }) {
      await db.insert(trustedDevices).values({ tokenHash, userId, expiresAt });
    },

    async find(tokenHash) {
      const [row] = await db
        .select({ userId: trustedDevices.userId, expiresAt: trustedDevices.expiresAt })
        .from(trustedDevices)
        .where(eq(trustedDevices.tokenHash, tokenHash))
        .limit(1);
      return row ?? null;
    },

    async delete(tokenHash) {
      await db.delete(trustedDevices).where(eq(trustedDevices.tokenHash, tokenHash));
    },

    async deleteExpired(now) {
      const rows = await db
        .delete(trustedDevices)
        .where(lte(trustedDevices.expiresAt, now))
        .returning({ tokenHash: trustedDevices.tokenHash });
      return rows.length;
    },
  };
}

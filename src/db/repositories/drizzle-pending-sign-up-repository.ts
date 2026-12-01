import { and, eq, gt, lte } from "drizzle-orm";
import type { PendingSignUpRepository } from "@/domain/auth/sign-up";
import type { Database } from "../database";
import { pendingSignUps } from "../schema";

export function createDrizzlePendingSignUpRepository(db: Database): PendingSignUpRepository {
  return {
    async save(signUp) {
      await db.insert(pendingSignUps).values(signUp);
    },

    // DELETE ... RETURNING in one statement: a link opened in two tabs creates one account.
    async consume(tokenHash, now) {
      const [row] = await db
        .delete(pendingSignUps)
        .where(and(eq(pendingSignUps.tokenHash, tokenHash), gt(pendingSignUps.expiresAt, now)))
        .returning({
          email: pendingSignUps.email,
          passwordHash: pendingSignUps.passwordHash,
          businessName: pendingSignUps.businessName,
          slug: pendingSignUps.slug,
        });
      return row ?? null;
    },

    async deleteExpired(now) {
      const rows = await db
        .delete(pendingSignUps)
        .where(lte(pendingSignUps.expiresAt, now))
        .returning({ tokenHash: pendingSignUps.tokenHash });
      return rows.length;
    },
  };
}

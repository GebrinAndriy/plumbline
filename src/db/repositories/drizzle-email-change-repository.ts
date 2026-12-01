import { and, eq, gt, lte } from "drizzle-orm";
import type { EmailChangeRepository } from "@/domain/auth/email-change";
import type { Database } from "../database";
import { emailChanges } from "../schema";

export function createDrizzleEmailChangeRepository(db: Database): EmailChangeRepository {
  return {
    async save(userId, change) {
      await db.insert(emailChanges).values({ userId, ...change }).onConflictDoUpdate({ target: emailChanges.userId, set: change });
    },

    // DELETE ... RETURNING in one statement: the link works once, even opened in two tabs.
    async consume(tokenHash, now) {
      const [row] = await db
        .delete(emailChanges)
        .where(and(eq(emailChanges.tokenHash, tokenHash), gt(emailChanges.expiresAt, now)))
        .returning({ userId: emailChanges.userId, newEmail: emailChanges.newEmail });
      return row ?? null;
    },

    async deleteExpired(now) {
      const rows = await db.delete(emailChanges).where(lte(emailChanges.expiresAt, now)).returning({ userId: emailChanges.userId });
      return rows.length;
    },
  };
}

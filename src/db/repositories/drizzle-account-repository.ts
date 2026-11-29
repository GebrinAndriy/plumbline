import { asc, eq } from "drizzle-orm";
import { EmailTakenError, SlugTakenError, type AccountRepository } from "@/domain/auth/account";
import type { Database } from "../database";
import { businessSlugs, businesses, sessions, users } from "../schema";
import { isUuid } from "./is-uuid";

export function createDrizzleAccountRepository(db: Database): AccountRepository {
  return {
    async findUserByEmail(email) {
      const [row] = await db
        .select({ id: users.id, email: users.email, passwordHash: users.passwordHash })
        .from(users)
        .where(eq(users.email, email))
        .limit(1);
      return row ?? null;
    },

    async createOwner({ email, passwordHash, business }) {
      // ON CONFLICT instead of a pre-check: two sign-ups racing for one email cannot both pass.
      return db.transaction(async (tx) => {
        const [user] = await tx
          .insert(users)
          .values({ email, passwordHash })
          .onConflictDoNothing({ target: users.email })
          .returning({ id: users.id });
        if (!user) throw new EmailTakenError();

        const [reserved] = await tx.select({ slug: businessSlugs.slug }).from(businessSlugs).where(eq(businessSlugs.slug, business.slug));
        if (reserved) throw new SlugTakenError();

        const [created] = await tx
          .insert(businesses)
          .values({ ownerId: user.id, slug: business.slug, name: business.name })
          .onConflictDoNothing({ target: businesses.slug })
          .returning({ id: businesses.id });
        if (!created) throw new SlugTakenError();

        return { userId: user.id };
      });
    },

    async findOwnedBusiness(userId) {
      if (!isUuid(userId)) return null;
      const [row] = await db
        .select({
          id: businesses.id,
          slug: businesses.slug,
          name: businesses.name,
          telegramChatId: businesses.telegramChatId,
          telegramChatName: businesses.telegramChatName,
          phone: businesses.phone,
          address: businesses.address,
          accentColor: businesses.accentColor,
          logoUrl: businesses.logoUrl,
        })
        .from(businesses)
        .where(eq(businesses.ownerId, userId))
        .orderBy(asc(businesses.createdAt))
        .limit(1);
      return row ?? null;
    },

    async findUserById(userId) {
      if (!isUuid(userId)) return null;
      const [user] = await db
        .select({ id: users.id, email: users.email, passwordHash: users.passwordHash })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);
      return user ?? null;
    },

    async changeEmail(userId, email) {
      if (!isUuid(userId)) return;
      const [owner] = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
      if (owner && owner.id !== userId) throw new EmailTakenError();
      try {
        await db.update(users).set({ email }).where(eq(users.id, userId));
      } catch (error) {
        // Another account took the email between the check and the update: the unique index decides.
        const cause = error instanceof Error && "cause" in error ? error.cause : error;
        if (typeof cause === "object" && cause !== null && "code" in cause && cause.code === "23505") throw new EmailTakenError();
        throw error;
      }
    },

    async changePassword(userId, passwordHash) {
      await db.transaction(async (tx) => {
        await tx.update(users).set({ passwordHash }).where(eq(users.id, userId));
        await tx.delete(sessions).where(eq(sessions.userId, userId));
      });
    },
  };
}

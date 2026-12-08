import { asc, eq, inArray } from "drizzle-orm";
import { EmailTakenError, SlugTakenError, type AccountRepository } from "@/domain/auth/account";
import type { Database } from "../database";
import { businessSlugs, businesses, passwordResets, services, sessions, trustedDevices, users } from "../schema";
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

    async isSlugTaken(slug) {
      const [inUse] = await db.select({ id: businesses.id }).from(businesses).where(eq(businesses.slug, slug)).limit(1);
      if (inUse) return true;
      const [reserved] = await db.select({ slug: businessSlugs.slug }).from(businessSlugs).where(eq(businessSlugs.slug, slug)).limit(1);
      return Boolean(reserved);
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
          questions: businesses.questions,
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
        await db.transaction(async (tx) => {
          await tx.update(users).set({ email }).where(eq(users.id, userId));
          await tx.delete(sessions).where(eq(sessions.userId, userId));
          await tx.delete(passwordResets).where(eq(passwordResets.userId, userId));
          await tx.delete(trustedDevices).where(eq(trustedDevices.userId, userId));
        });
      } catch (error) {
        // Another account took the email between the check and the update: the unique index decides.
        const cause = error instanceof Error && "cause" in error ? error.cause : error;
        if (typeof cause === "object" && cause !== null && "code" in cause && cause.code === "23505") throw new EmailTakenError();
        throw error;
      }
    },

    async deleteOwner(userId) {
      if (!isUuid(userId)) return { photos: [] };
      return db.transaction(async (tx) => {
        // Photos are read before the cascade removes the rows that point at them.
        const owned = await tx.select({ id: businesses.id, logoUrl: businesses.logoUrl }).from(businesses).where(eq(businesses.ownerId, userId));
        const ids = owned.map((b) => b.id);
        const offered = ids.length > 0 ? await tx.select({ choices: services.choices }).from(services).where(inArray(services.businessId, ids)) : [];
        const photos = [
          ...owned.flatMap((b) => (b.logoUrl ? [b.logoUrl] : [])),
          ...offered.flatMap((s) => s.choices.flatMap((g) => g.options.flatMap((o) => (o.imageUrl ? [o.imageUrl] : [])))),
        ];

        // owner_id is ON DELETE SET NULL (the demo has no owner), so the businesses are deleted explicitly.
        await tx.delete(businesses).where(eq(businesses.ownerId, userId));
        await tx.delete(users).where(eq(users.id, userId));
        return { photos };
      });
    },

    async changePassword(userId, passwordHash) {
      await db.transaction(async (tx) => {
        await tx.update(users).set({ passwordHash }).where(eq(users.id, userId));
        await tx.delete(sessions).where(eq(sessions.userId, userId));
        await tx.delete(trustedDevices).where(eq(trustedDevices.userId, userId));
      });
    },
  };
}

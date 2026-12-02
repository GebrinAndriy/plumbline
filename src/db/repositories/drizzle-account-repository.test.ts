import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { EmailTakenError, SlugTakenError, type AccountRepository } from "@/domain/auth/account";
import type { SessionRepository } from "@/domain/auth/session";
import type { Database } from "../database";
import { users } from "../schema";
import { createTestDb } from "../testing/create-test-db";
import { createDrizzleAccountRepository } from "./drizzle-account-repository";
import { createDrizzleCatalogRepository } from "./drizzle-catalog-repository";
import { createDrizzleLeadRepository } from "./drizzle-lead-repository";
import { createDrizzlePasswordResetRepository } from "./drizzle-password-reset-repository";
import { createDrizzleSessionRepository } from "./drizzle-session-repository";

let db: Database;
let close: () => Promise<void>;
let accounts: AccountRepository;
let sessions: SessionRepository;

beforeEach(async () => {
  ({ db, close } = await createTestDb());
  accounts = createDrizzleAccountRepository(db);
  sessions = createDrizzleSessionRepository(db);
}, 30_000);

afterEach(() => close());

const owner = {
  email: "owner@example.com",
  passwordHash: "scrypt$hash",
  business: { slug: "blinds", name: "Blinds" },
};

describe("accounts", () => {
  it("finds a user by id and changes their email, refusing one another account uses", async () => {
    const { userId } = await accounts.createOwner(owner);
    await accounts.createOwner({ ...owner, email: "taken@example.com", business: { slug: "other", name: "Other" } });

    expect(await accounts.findUserById(userId)).toMatchObject({ email: "owner@example.com" });
    await accounts.changeEmail(userId, "new@example.com");
    expect(await accounts.findUserByEmail("new@example.com")).toMatchObject({ id: userId });
    await expect(accounts.changeEmail(userId, "taken@example.com")).rejects.toThrow(EmailTakenError);
    expect(await accounts.findUserById("not-a-uuid")).toBeNull();
  });

  it("does not give a new owner an address another business used before", async () => {
    const { userId } = await accounts.createOwner(owner);
    const business = await accounts.findOwnedBusiness(userId);
    await createDrizzleCatalogRepository(db).changeSlug(business!.id, "blinds-new");

    await expect(accounts.createOwner({ ...owner, email: "second@example.com" })).rejects.toThrow(SlugTakenError);
  });

  it("creates an owner together with their business", async () => {
    const { userId } = await accounts.createOwner(owner);

    expect(await accounts.findUserByEmail("owner@example.com")).toEqual({
      id: userId,
      email: "owner@example.com",
      passwordHash: "scrypt$hash",
    });
    expect(await accounts.findOwnedBusiness(userId)).toMatchObject({ slug: "blinds", name: "Blinds" });
  });

  it("rejects a taken email", async () => {
    await accounts.createOwner(owner);
    await expect(
      accounts.createOwner({ ...owner, business: { slug: "other", name: "Other" } }),
    ).rejects.toThrow(EmailTakenError);
  });

  it("does not keep the user when the business address is taken", async () => {
    await createDrizzleCatalogRepository(db).createBusiness({
      slug: "blinds",
      name: "Someone else",
      telegramChatId: null,
    });

    await expect(accounts.createOwner(owner)).rejects.toThrow(SlugTakenError);
    expect(await db.select().from(users)).toEqual([]);
  });

  it("finds no business for a user who owns none", async () => {
    expect(await accounts.findOwnedBusiness("not-a-uuid")).toBeNull();
  });

  it("changes the password and signs the user out everywhere", async () => {
    const { userId } = await accounts.createOwner(owner);
    const other = await accounts.createOwner({ ...owner, email: "other@example.com", business: { slug: "other", name: "Other" } });
    const expiresAt = new Date("2026-12-14T12:00:00Z");
    await sessions.create("laptop", { userId, expiresAt });
    await sessions.create("other-user", { userId: other.userId, expiresAt });

    await accounts.changePassword(userId, "scrypt$new");

    expect((await accounts.findUserByEmail(owner.email))?.passwordHash).toBe("scrypt$new");
    expect(await sessions.find("laptop")).toBeNull();
    expect(await sessions.find("other-user")).not.toBeNull();
  });

  it("changes the email, signs the user out everywhere and cancels a reset link sent to the old address", async () => {
    const { userId } = await accounts.createOwner(owner);
    const other = await accounts.createOwner({ ...owner, email: "other@example.com", business: { slug: "other", name: "Other" } });
    const expiresAt = new Date("2026-12-14T12:00:00Z");
    const resets = createDrizzlePasswordResetRepository(db);
    await sessions.create("laptop", { userId, expiresAt });
    await sessions.create("other-user", { userId: other.userId, expiresAt });
    await resets.save(userId, { tokenHash: "reset-to-old-address", expiresAt });

    await accounts.changeEmail(userId, "new@example.com");

    expect(await sessions.find("laptop")).toBeNull();
    expect(await resets.consume("reset-to-old-address", new Date("2026-12-14T11:00:00Z"))).toBeNull();
    expect(await sessions.find("other-user")).not.toBeNull();
  });

  it("keeps sessions and the email when the new address is taken", async () => {
    const { userId } = await accounts.createOwner(owner);
    await accounts.createOwner({ ...owner, email: "taken@example.com", business: { slug: "other", name: "Other" } });
    await sessions.create("laptop", { userId, expiresAt: new Date("2026-12-14T12:00:00Z") });

    await expect(accounts.changeEmail(userId, "taken@example.com")).rejects.toThrow(EmailTakenError);

    expect(await sessions.find("laptop")).not.toBeNull();
    expect(await accounts.findUserById(userId)).toMatchObject({ email: owner.email });
  });
});

describe("isSlugTaken", () => {
  it("counts an address in use and one a business used before, not a free one", async () => {
    const { userId } = await accounts.createOwner(owner);
    const business = await accounts.findOwnedBusiness(userId);
    await createDrizzleCatalogRepository(db).changeSlug(business!.id, "blinds-dublin");

    expect(await accounts.isSlugTaken("blinds-dublin")).toBe(true);
    expect(await accounts.isSlugTaken("blinds")).toBe(true);
    expect(await accounts.isSlugTaken("free-address")).toBe(false);
  });
});

describe("sessions", () => {
  it("stores, finds and deletes a session", async () => {
    const { userId } = await accounts.createOwner(owner);
    const expiresAt = new Date("2026-12-14T12:00:00Z");

    await sessions.create("token-hash", { userId, expiresAt });
    expect(await sessions.find("token-hash")).toEqual({ userId, expiresAt });

    await sessions.delete("token-hash");
    expect(await sessions.find("token-hash")).toBeNull();
  });

  it("deletes only sessions that have expired", async () => {
    const { userId } = await accounts.createOwner(owner);
    const now = new Date("2026-12-14T12:00:00Z");
    await sessions.create("expired", { userId, expiresAt: now });
    await sessions.create("live", { userId, expiresAt: new Date("2026-12-14T12:00:01Z") });

    expect(await sessions.deleteExpired(now)).toBe(1);
    expect(await sessions.find("expired")).toBeNull();
    expect(await sessions.find("live")).not.toBeNull();
  });
});

describe("deleteOwner", () => {
  it("deletes the owner with their business, services and requests, and hands back its photos", async () => {
    const catalog = createDrizzleCatalogRepository(db);
    const leads = createDrizzleLeadRepository(db);
    const { userId } = await accounts.createOwner(owner);
    const { userId: otherId } = await accounts.createOwner({ ...owner, email: "other@example.com", business: { slug: "other", name: "Other" } });
    const demo = await catalog.createBusiness({ slug: "demo", name: "Demo", telegramChatId: null });
    const business = (await accounts.findOwnedBusiness(userId))!;

    await catalog.setLogoUrl(business.id, "https://blob.test/logo.png");
    const service = await catalog.createService({
      businessId: business.id,
      name: "Curtains",
      rule: { kind: "fixed", price: 1_000 },
      surcharges: [],
      choices: [{ id: "fabric", label: "Fabric", options: [
        { id: "a", label: "A", kind: "flat", amount: 0, imageUrl: "https://blob.test/a.png" },
        { id: "b", label: "B", kind: "flat", amount: 0 },
      ] }],
    });
    const input = { kind: "fixed", quantity: 1 } as const;
    const { lead } = await leads.create({
      businessId: business.id,
      customerName: "Aoife",
      phone: "+353871234567",
      items: [{ serviceId: service.id, serviceName: "Curtains", input, quote: { lines: [{ label: "Curtains", amount: 1_000 }], total: 1_000 } }],
      idempotencyKey: "k1",
    });
    await leads.addNote(business.id, lead.id, "Call back", new Date());
    await sessions.create("token-hash", { userId, expiresAt: new Date(Date.now() + 60_000) });

    expect(await accounts.deleteOwner(userId)).toEqual({ photos: ["https://blob.test/logo.png", "https://blob.test/a.png"] });

    expect(await accounts.findUserById(userId)).toBeNull();
    expect(await catalog.findBusinessBySlug("blinds")).toBeNull();
    expect(await leads.findWithHistory(business.id, lead.id)).toBeNull();
    expect(await sessions.find("token-hash")).toBeNull();
    expect(await accounts.findOwnedBusiness(otherId)).toMatchObject({ slug: "other" });
    expect(await catalog.findBusinessBySlug("demo")).toMatchObject({ id: demo.id });
  });
});

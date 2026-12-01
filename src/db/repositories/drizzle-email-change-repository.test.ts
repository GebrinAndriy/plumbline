import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { EmailChangeRepository } from "@/domain/auth/email-change";
import { createTestDb } from "../testing/create-test-db";
import { createDrizzleAccountRepository } from "./drizzle-account-repository";
import { createDrizzleEmailChangeRepository } from "./drizzle-email-change-repository";

let close: () => Promise<void>;
let changes: EmailChangeRepository;
let userId: string;

const now = new Date("2026-12-01T10:00:00Z");
const later = new Date("2026-12-01T11:00:00Z");

beforeEach(async () => {
  const test = await createTestDb();
  close = test.close;
  changes = createDrizzleEmailChangeRepository(test.db);
  ({ userId } = await createDrizzleAccountRepository(test.db).createOwner({
    email: "owner@example.com",
    passwordHash: "scrypt$hash",
    business: { slug: "blinds", name: "Blinds" },
  }));
}, 30_000);

afterEach(() => close());

describe("email changes", () => {
  it("keeps one link per user and returns it once", async () => {
    await changes.save(userId, { newEmail: "first@example.com", tokenHash: "hash-1", expiresAt: later });
    await changes.save(userId, { newEmail: "second@example.com", tokenHash: "hash-2", expiresAt: later });

    expect(await changes.consume("hash-1", now)).toBeNull();
    expect(await changes.consume("hash-2", now)).toEqual({ userId, newEmail: "second@example.com" });
    expect(await changes.consume("hash-2", now)).toBeNull();
  });

  it("refuses and then deletes an expired link", async () => {
    await changes.save(userId, { newEmail: "new@example.com", tokenHash: "hash-1", expiresAt: now });

    expect(await changes.consume("hash-1", now)).toBeNull();
    expect(await changes.deleteExpired(now)).toBe(1);
  });
});

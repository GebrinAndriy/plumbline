import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { PendingSignUpRepository } from "@/domain/auth/sign-up";
import { createTestDb } from "../testing/create-test-db";
import { createDrizzlePendingSignUpRepository } from "./drizzle-pending-sign-up-repository";

let close: () => Promise<void>;
let pending: PendingSignUpRepository;

beforeEach(async () => {
  const test = await createTestDb();
  close = test.close;
  pending = createDrizzlePendingSignUpRepository(test.db);
}, 30_000);

afterEach(() => close());

const now = new Date("2026-12-01T10:00:00Z");
const later = new Date("2026-12-02T10:00:00Z");
const signUp = { email: "owner@example.com", passwordHash: "scrypt$hash", businessName: "Blinds", slug: "blinds" };

describe("pending sign-ups", () => {
  it("returns a sign-up once, by its token", async () => {
    await pending.save({ ...signUp, tokenHash: "hash-1", expiresAt: later });

    expect(await pending.consume("unknown", now)).toBeNull();
    expect(await pending.consume("hash-1", now)).toEqual(signUp);
    expect(await pending.consume("hash-1", now)).toBeNull();
  });

  it("refuses an expired link and deletes only the expired ones", async () => {
    await pending.save({ ...signUp, tokenHash: "old", expiresAt: now });
    await pending.save({ ...signUp, tokenHash: "fresh", expiresAt: later });

    expect(await pending.consume("old", now)).toBeNull();
    expect(await pending.deleteExpired(now)).toBe(1);
    expect(await pending.consume("fresh", now)).toEqual(signUp);
  });
});

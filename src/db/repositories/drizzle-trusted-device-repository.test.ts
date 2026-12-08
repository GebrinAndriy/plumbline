import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { AccountRepository } from "@/domain/auth/account";
import type { TrustedDeviceRepository } from "@/domain/auth/trusted-device";
import type { Database } from "../database";
import { createTestDb } from "../testing/create-test-db";
import { createDrizzleAccountRepository } from "./drizzle-account-repository";
import { createDrizzleTrustedDeviceRepository } from "./drizzle-trusted-device-repository";

let db: Database;
let close: () => Promise<void>;
let accounts: AccountRepository;
let devices: TrustedDeviceRepository;

beforeEach(async () => {
  ({ db, close } = await createTestDb());
  accounts = createDrizzleAccountRepository(db);
  devices = createDrizzleTrustedDeviceRepository(db);
});

afterEach(() => close());

const owner = (email: string, slug: string) => ({ email, passwordHash: "scrypt$hash", business: { slug, name: slug } });
const expiresAt = new Date("2027-06-01T12:00:00Z");

describe("trusted devices", () => {
  it("stores, finds and deletes a device", async () => {
    const { userId } = await accounts.createOwner(owner("owner@example.com", "blinds"));

    await devices.create("device-hash", { userId, expiresAt });
    expect(await devices.find("device-hash")).toEqual({ userId, expiresAt });

    await devices.delete("device-hash");
    expect(await devices.find("device-hash")).toBeNull();
  });

  it("deletes only devices that have expired", async () => {
    const { userId } = await accounts.createOwner(owner("owner@example.com", "blinds"));
    await devices.create("expired", { userId, expiresAt });
    await devices.create("live", { userId, expiresAt: new Date(expiresAt.getTime() + 1_000) });

    expect(await devices.deleteExpired(expiresAt)).toBe(1);
    expect(await devices.find("live")).not.toBeNull();
  });

  it("forgets every device of an owner who changes the password or email, or deletes the account", async () => {
    const first = await accounts.createOwner(owner("first@example.com", "first"));
    const second = await accounts.createOwner(owner("second@example.com", "second"));
    const third = await accounts.createOwner(owner("third@example.com", "third"));
    const other = await accounts.createOwner(owner("other@example.com", "other"));
    for (const [hash, userId] of [["first", first.userId], ["second", second.userId], ["third", third.userId], ["other", other.userId]]) {
      await devices.create(hash, { userId, expiresAt });
    }

    await accounts.changePassword(first.userId, "scrypt$new");
    await accounts.changeEmail(second.userId, "second-new@example.com");
    await accounts.deleteOwner(third.userId);

    expect(await devices.find("first")).toBeNull();
    expect(await devices.find("second")).toBeNull();
    expect(await devices.find("third")).toBeNull();
    expect(await devices.find("other")).not.toBeNull();
  });
});

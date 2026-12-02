import { beforeEach, describe, expect, it } from "vitest";
import { EMAIL_CHANGE_TTL_MS, confirmEmailChange, requestEmailChange, type EmailChangeRepository } from "./email-change";
import { fakeAccounts, fakeHasher } from "./fakes.test-utils";

const now = new Date("2026-12-01T10:00:00Z");

type Row = { userId: string; newEmail: string; expiresAt: Date };

function fakeChanges(): EmailChangeRepository & { rows: Map<string, Row> } {
  const rows = new Map<string, Row>();
  return {
    rows,
    async save(userId, { tokenHash, ...change }) {
      for (const [hash, row] of rows) if (row.userId === userId) rows.delete(hash);
      rows.set(tokenHash, { userId, ...change });
    },
    async consume(tokenHash, at) {
      const row = rows.get(tokenHash);
      rows.delete(tokenHash);
      return row && row.expiresAt > at ? { userId: row.userId, newEmail: row.newEmail } : null;
    },
    deleteExpired: async () => 0,
  };
}

let accounts: ReturnType<typeof fakeAccounts>;
let changes: ReturnType<typeof fakeChanges>;
const deps = (token = "token-1") => ({
  accounts,
  changes,
  hasher: fakeHasher(),
  generateToken: () => token,
  hashToken: (t: string) => `hash:${t}`,
});

beforeEach(async () => {
  accounts = fakeAccounts();
  changes = fakeChanges();
  for (const email of ["owner@example.com", "other@example.com"]) {
    await accounts.createOwner({ email, passwordHash: "hashed:secret-1", business: { slug: email.split("@")[0], name: "B" } });
  }
});

describe("requestEmailChange", () => {
  it("keeps the email until the new address confirms, and tells the old one", async () => {
    expect(await requestEmailChange(deps(), "user-1", "secret-1", "  New@Example.com ", now)).toEqual({
      ok: true,
      emails: {
        notice: { to: "owner@example.com", newEmail: "new@example.com" },
        link: { kind: "confirm", to: "new@example.com", token: "token-1" },
      },
    });
    expect(await accounts.findUserById("user-1")).toMatchObject({ email: "owner@example.com" });
    expect(changes.rows.get("hash:token-1")).toEqual({
      userId: "user-1",
      newEmail: "new@example.com",
      expiresAt: new Date(now.getTime() + EMAIL_CHANGE_TTL_MS),
    });
  });

  it("answers the same for an email another account uses, and saves no link", async () => {
    expect(await requestEmailChange(deps(), "user-1", "secret-1", "other@example.com", now)).toMatchObject({
      ok: true,
      emails: { link: { kind: "in_use", to: "other@example.com" } },
    });
    expect(changes.rows.size).toBe(0);
  });

  it("refuses a wrong current password and the email the account already has", async () => {
    expect(await requestEmailChange(deps(), "user-1", "guess", "new@example.com", now)).toMatchObject({ ok: false, field: "currentPassword" });
    expect(await requestEmailChange(deps(), "user-1", "secret-1", "Owner@example.com", now)).toMatchObject({ ok: false, field: "email" });
  });

  it("replaces an earlier link with the newest one", async () => {
    await requestEmailChange(deps("token-1"), "user-1", "secret-1", "first@example.com", now);
    await requestEmailChange(deps("token-2"), "user-1", "secret-1", "second@example.com", now);

    expect(await confirmEmailChange(deps(), "token-1", now)).toEqual({ ok: false, reason: "invalid" });
    expect(await confirmEmailChange(deps(), "token-2", now)).toEqual({
      ok: true,
      userId: "user-1",
      oldEmail: "owner@example.com",
      newEmail: "second@example.com",
    });
    expect(await accounts.findUserById("user-1")).toMatchObject({ email: "second@example.com" });
  });
});

describe("confirmEmailChange", () => {
  it("refuses an expired link and keeps the email", async () => {
    await requestEmailChange(deps(), "user-1", "secret-1", "new@example.com", now);

    expect(await confirmEmailChange(deps(), "token-1", new Date(now.getTime() + EMAIL_CHANGE_TTL_MS))).toEqual({ ok: false, reason: "invalid" });
    expect(await accounts.findUserById("user-1")).toMatchObject({ email: "owner@example.com" });
  });

  it("keeps the email when another account took the address meanwhile", async () => {
    await requestEmailChange(deps(), "user-1", "secret-1", "new@example.com", now);
    await accounts.changeEmail("user-2", "new@example.com");

    expect(await confirmEmailChange(deps(), "token-1", now)).toEqual({ ok: false, reason: "email_taken" });
    expect(await accounts.findUserById("user-1")).toMatchObject({ email: "owner@example.com" });
  });
});

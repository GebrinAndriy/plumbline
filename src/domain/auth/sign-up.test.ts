import { beforeEach, describe, expect, it } from "vitest";
import { fakeAccounts, fakeHasher } from "./fakes.test-utils";
import { SIGN_UP_TTL_MS, confirmSignUp, requestSignUp, type PendingSignUp, type PendingSignUpRepository, type SignUpInput } from "./sign-up";

const now = new Date("2026-12-01T10:00:00Z");

function fakePending(): PendingSignUpRepository & { rows: Map<string, PendingSignUp & { expiresAt: Date }> } {
  const rows = new Map<string, PendingSignUp & { expiresAt: Date }>();
  return {
    rows,
    save: async ({ tokenHash, ...signUp }) => void rows.set(tokenHash, signUp),
    async consume(tokenHash, at) {
      const row = rows.get(tokenHash);
      rows.delete(tokenHash);
      if (!row || row.expiresAt <= at) return null;
      return { email: row.email, passwordHash: row.passwordHash, businessName: row.businessName, slug: row.slug };
    },
    deleteExpired: async () => 0,
  };
}

let accounts: ReturnType<typeof fakeAccounts>;
let pending: ReturnType<typeof fakePending>;
const tokens = { generateToken: () => "token-1", hashToken: (token: string) => `hash:${token}` };
const deps = () => ({ accounts, pending, hasher: fakeHasher(), ...tokens, slugSuffix: () => "a1b2" });

beforeEach(() => {
  accounts = fakeAccounts();
  pending = fakePending();
});

const input: SignUpInput = {
  email: "  Owner@Example.com ",
  password: "correct horse battery",
  businessName: "Blinds Dublin",
  slug: "blinds-dublin",
};

describe("requestSignUp", () => {
  it("creates no account, only a pending sign-up with a link that lasts a day", async () => {
    expect(await requestSignUp(deps(), input, now)).toEqual({ ok: true, email: { kind: "confirm", to: "owner@example.com", token: "token-1" } });
    expect(accounts.owners).toEqual([]);
    expect(pending.rows.get("hash:token-1")).toEqual({
      email: "owner@example.com",
      passwordHash: "hashed:correct horse battery",
      businessName: "Blinds Dublin",
      slug: "blinds-dublin",
      expiresAt: new Date(now.getTime() + SIGN_UP_TTL_MS),
    });
  });

  it("answers the same for a registered email and only warns its owner by email", async () => {
    await accounts.createOwner({ email: "owner@example.com", passwordHash: "x", business: { slug: "first", name: "First" } });

    expect(await requestSignUp(deps(), input, now)).toEqual({ ok: true, email: { kind: "already_registered", to: "owner@example.com" } });
    expect(pending.rows.size).toBe(0);
  });

  it("reports a page address another business uses", async () => {
    await accounts.createOwner({ email: "other@example.com", passwordHash: "x", business: { slug: "blinds-dublin", name: "Other" } });

    expect(await requestSignUp(deps(), input, now)).toMatchObject({ ok: false, field: "slug" });
  });
});

describe("confirmSignUp", () => {
  it("creates the owner from the link, once", async () => {
    await requestSignUp(deps(), input, now);

    expect(await confirmSignUp(deps(), "token-1", now)).toEqual({ ok: true, userId: "user-1", slug: "blinds-dublin" });
    expect(accounts.owners[0]).toEqual({
      email: "owner@example.com",
      passwordHash: "hashed:correct horse battery",
      business: { slug: "blinds-dublin", name: "Blinds Dublin" },
    });
    expect(await confirmSignUp(deps(), "token-1", now)).toEqual({ ok: false, reason: "invalid" });
  });

  it("refuses an expired or unknown link", async () => {
    await requestSignUp(deps(), input, now);

    expect(await confirmSignUp(deps(), "token-1", new Date(now.getTime() + SIGN_UP_TTL_MS))).toEqual({ ok: false, reason: "invalid" });
    expect(await confirmSignUp(deps(), "forged", now)).toEqual({ ok: false, reason: "invalid" });
    expect(accounts.owners).toEqual([]);
  });

  it("gives the page a short ending when another business took the address meanwhile", async () => {
    await requestSignUp(deps(), input, now);
    await accounts.createOwner({ email: "fast@example.com", passwordHash: "x", business: { slug: "blinds-dublin", name: "Fast" } });

    expect(await confirmSignUp(deps(), "token-1", now)).toMatchObject({ ok: true, slug: "blinds-dublin-a1b2" });
  });

  it("does not create a second account when the email was confirmed through another link", async () => {
    await requestSignUp(deps(), input, now);
    await requestSignUp({ ...deps(), generateToken: () => "token-2" }, { ...input, slug: "second" }, now);
    await confirmSignUp(deps(), "token-2", now);

    expect(await confirmSignUp(deps(), "token-1", now)).toEqual({ ok: false, reason: "email_taken" });
    expect(accounts.owners).toHaveLength(1);
  });
});

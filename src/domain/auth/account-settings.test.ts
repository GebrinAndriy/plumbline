import { beforeEach, describe, expect, it } from "vitest";
import { changeAccountEmail, changeAccountPassword } from "./account-settings";
import { fakeAccounts, fakeHasher } from "./fakes.test-utils";

let deps: { accounts: ReturnType<typeof fakeAccounts>; hasher: ReturnType<typeof fakeHasher> };

beforeEach(async () => {
  deps = { accounts: fakeAccounts(), hasher: fakeHasher() };
  for (const email of ["owner@example.com", "other@example.com"]) {
    await deps.accounts.createOwner({ email, passwordHash: "hashed:secret-1", business: { slug: email.split("@")[0], name: "B" } });
  }
});

describe("changeAccountEmail", () => {
  it("changes the email, stored in its normal form", async () => {
    expect(await changeAccountEmail(deps, "user-1", "secret-1", "  New@Example.com ")).toEqual({ ok: true });
    expect(await deps.accounts.findUserById("user-1")).toMatchObject({ email: "new@example.com" });
  });

  it("refuses a wrong current password and an email another account uses", async () => {
    expect(await changeAccountEmail(deps, "user-1", "guess", "new@example.com")).toMatchObject({ ok: false, field: "currentPassword" });
    expect(await changeAccountEmail(deps, "user-1", "secret-1", "other@example.com")).toEqual({
      ok: false,
      field: "email",
      message: "An account with this email already exists",
    });
    expect(await deps.accounts.findUserById("user-1")).toMatchObject({ email: "owner@example.com" });
  });
});

describe("changeAccountPassword", () => {
  it("stores the hash of the new password", async () => {
    expect(await changeAccountPassword(deps, "user-1", "secret-1", "new-secret-2")).toEqual({ ok: true });
    expect(await deps.accounts.findUserById("user-1")).toMatchObject({ passwordHash: "hashed:new-secret-2" });
  });

  it("keeps the old password when the current one is wrong", async () => {
    expect(await changeAccountPassword(deps, "user-1", "guess", "new-secret-2")).toMatchObject({ ok: false, field: "currentPassword" });
    expect(await deps.accounts.findUserById("user-1")).toMatchObject({ passwordHash: "hashed:secret-1" });
  });

  it("still checks a password for an unknown user, so timing reveals nothing", async () => {
    expect(await changeAccountPassword(deps, "user-9", "secret-1", "x")).toMatchObject({ ok: false });
    expect(deps.hasher.verifyCalls).toBe(1);
  });
});

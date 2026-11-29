import type { ImageStorage } from "../catalog/image-file";
import { EmailTakenError, normalizeEmail, type AccountRepository, type PasswordHasher } from "./account";

type Deps = { accounts: AccountRepository; hasher: PasswordHasher };

export type AccountChangeResult = { ok: true } | { ok: false; field: "currentPassword" | "email"; message: string };

const WRONG_PASSWORD: AccountChangeResult = { ok: false, field: "currentPassword", message: "The current password is not right" };

// Both changes ask for the current password, so a session left open on a shared computer cannot take the account over.
async function verifyCurrent({ accounts, hasher }: Deps, userId: string, password: string): Promise<boolean> {
  const user = await accounts.findUserById(userId);
  const valid = await hasher.verify(password, user?.passwordHash ?? null);
  return user !== null && valid;
}

export async function changeAccountEmail(deps: Deps, userId: string, currentPassword: string, email: string): Promise<AccountChangeResult> {
  if (!(await verifyCurrent(deps, userId, currentPassword))) return WRONG_PASSWORD;
  try {
    await deps.accounts.changeEmail(userId, normalizeEmail(email));
    return { ok: true };
  } catch (error) {
    if (error instanceof EmailTakenError) return { ok: false, field: "email", message: error.message };
    throw error;
  }
}

// Ends every session of the user; the caller starts a fresh one for the device that made the change.
export async function changeAccountPassword(deps: Deps, userId: string, currentPassword: string, newPassword: string): Promise<AccountChangeResult> {
  if (!(await verifyCurrent(deps, userId, currentPassword))) return WRONG_PASSWORD;
  await deps.accounts.changePassword(userId, await deps.hasher.hash(newPassword));
  return { ok: true };
}

// The database goes first: a file left behind costs a little storage, a row left pointing at a deleted
// file would show a broken image. Files are removed one by one, so one failure does not stop the rest.
export async function deleteAccount(deps: Deps & { storage: ImageStorage | null }, userId: string, currentPassword: string): Promise<AccountChangeResult> {
  if (!(await verifyCurrent(deps, userId, currentPassword))) return WRONG_PASSWORD;
  const { photos } = await deps.accounts.deleteOwner(userId);
  const { storage } = deps;
  if (storage) await Promise.all(photos.map((url) => storage.remove(url)));
  return { ok: true };
}

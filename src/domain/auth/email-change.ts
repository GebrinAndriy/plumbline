import { EmailTakenError, normalizeEmail, type AccountRepository, type PasswordHasher } from "./account";
import { WRONG_PASSWORD, verifyCurrent } from "./account-settings";

export interface EmailChangeRepository {
  // One pending change per user: a new request replaces the earlier link.
  save(userId: string, change: { newEmail: string; tokenHash: string; expiresAt: Date }): Promise<void>;
  /** Deletes the change and returns it, or null if the link is unknown, used or expired. */
  consume(tokenHash: string, now: Date): Promise<{ userId: string; newEmail: string } | null>;
  deleteExpired(now: Date): Promise<number>;
}

export const EMAIL_CHANGE_TTL_MS = 60 * 60_000;

// The old address is always told, so a stolen session cannot move the account away unnoticed.
export type EmailChangeEmails = {
  notice: { to: string; newEmail: string };
  link: { kind: "confirm"; to: string; token: string } | { kind: "in_use"; to: string };
};

export type EmailChangeRequest =
  | { ok: true; emails: EmailChangeEmails }
  | { ok: false; field: "currentPassword" | "email"; message: string };

type RequestDeps = {
  accounts: Pick<AccountRepository, "findUserById" | "findUserByEmail">;
  hasher: Pick<PasswordHasher, "verify">;
  changes: Pick<EmailChangeRepository, "save">;
  generateToken: () => string;
  hashToken: (token: string) => string;
};

// The email changes only once the new address opens the link, so it must be an address the owner reads.
export async function requestEmailChange(
  deps: RequestDeps,
  userId: string,
  currentPassword: string,
  email: string,
  now: Date,
): Promise<EmailChangeRequest> {
  if (!(await verifyCurrent(deps, userId, currentPassword))) return WRONG_PASSWORD;
  const user = await deps.accounts.findUserById(userId);
  if (!user) return WRONG_PASSWORD;

  const newEmail = normalizeEmail(email);
  if (newEmail === user.email) return { ok: false, field: "email", message: "This is already your email" };
  const notice = { to: user.email, newEmail };
  // Answered like a free address, so the form does not reveal which emails have an account.
  if (await deps.accounts.findUserByEmail(newEmail)) return { ok: true, emails: { notice, link: { kind: "in_use", to: newEmail } } };

  const token = deps.generateToken();
  await deps.changes.save(userId, { newEmail, tokenHash: deps.hashToken(token), expiresAt: new Date(now.getTime() + EMAIL_CHANGE_TTL_MS) });
  return { ok: true, emails: { notice, link: { kind: "confirm", to: newEmail, token } } };
}

export type ConfirmEmailChangeResult =
  | { ok: true; userId: string; oldEmail: string; newEmail: string }
  | { ok: false; reason: "invalid" | "email_taken" };

type ConfirmDeps = {
  accounts: Pick<AccountRepository, "changeEmail" | "findUserById">;
  changes: Pick<EmailChangeRepository, "consume">;
  hashToken: (token: string) => string;
};

export async function confirmEmailChange({ accounts, changes, hashToken }: ConfirmDeps, token: string, now: Date): Promise<ConfirmEmailChangeResult> {
  const change = await changes.consume(hashToken(token), now);
  if (!change) return { ok: false, reason: "invalid" };
  const user = await accounts.findUserById(change.userId);
  if (!user) return { ok: false, reason: "invalid" };
  try {
    await accounts.changeEmail(change.userId, change.newEmail);
    return { ok: true, userId: change.userId, oldEmail: user.email, newEmail: change.newEmail };
  } catch (error) {
    if (error instanceof EmailTakenError) return { ok: false, reason: "email_taken" };
    throw error;
  }
}

"use server";

import { getRepositories } from "@/db/get-repositories";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { changeAccountPassword, deleteAccount, type AccountChangeResult } from "@/domain/auth/account-settings";
import { requestEmailChange } from "@/domain/auth/email-change";
import { RATE_LIMITS, retryMessage } from "@/domain/rate-limit/rate-limit";
import { appOrigin } from "@/lib/app-origin";
import { endSession, requireOwner, startSession } from "@/lib/auth/current-owner";
import { scryptHasher } from "@/lib/auth/scrypt-hasher";
import { generateSecretToken, hashSecretToken } from "@/lib/auth/secret-token";
import { emailChangeEmails } from "@/lib/email/email-change-emails";
import { sendEmail } from "@/lib/email/send-email";
import { toFieldErrors, type FieldErrors } from "@/lib/field-errors";
import { limitBySubject } from "@/lib/rate-limit/rate-limiter";
import { getImageStorage } from "@/lib/storage/vercel-blob-image-storage";
import { changeEmailSchema, changePasswordSchema, deleteAccountSchema } from "../../(auth)/auth-schemas";

export type AccountFormState = { fieldErrors: FieldErrors; message?: string; saved?: number; sentTo?: string };

function failed(result: Extract<AccountChangeResult, { ok: false }>): AccountFormState {
  return { fieldErrors: { [result.field]: result.message } };
}

async function limited(userId: string): Promise<AccountFormState | null> {
  const limit = await limitBySubject(RATE_LIMITS.accountChangeByUser, userId);
  return limit.allowed ? null : { fieldErrors: {}, message: retryMessage(limit.retryAfterMs) };
}

export async function changeEmailAction(previous: AccountFormState, formData: FormData): Promise<AccountFormState> {
  const { userId } = await requireOwner();
  const parsed = changeEmailSchema.safeParse({ email: formData.get("email"), currentPassword: formData.get("emailCurrentPassword") });
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error) };
  const blocked = await limited(userId);
  if (blocked) return blocked;

  const { accounts, emailChanges } = getRepositories();
  const deps = { accounts, hasher: scryptHasher, changes: emailChanges, generateToken: generateSecretToken, hashToken: hashSecretToken };
  const result = await requestEmailChange(deps, userId, parsed.data.currentPassword, parsed.data.email, new Date());
  if (!result.ok) return failed(result);

  after(async () => {
    const origin = await appOrigin();
    // Each email on its own, so a failure to reach one address does not stop the other.
    for (const message of emailChangeEmails(result.emails, origin)) {
      try {
        await sendEmail(message);
      } catch (error) {
        console.error("Email change message was not sent:", error instanceof Error ? error.message : error);
      }
    }
  });
  return { fieldErrors: {}, saved: (previous.saved ?? 0) + 1, sentTo: parsed.data.email };
}

export async function changePasswordAction(previous: AccountFormState, formData: FormData): Promise<AccountFormState> {
  const { userId } = await requireOwner();
  const parsed = changePasswordSchema.safeParse({
    currentPassword: formData.get("passwordCurrentPassword"),
    newPassword: formData.get("newPassword"),
  });
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error) };
  const blocked = await limited(userId);
  if (blocked) return blocked;

  const deps = { accounts: getRepositories().accounts, hasher: scryptHasher };
  const result = await changeAccountPassword(deps, userId, parsed.data.currentPassword, parsed.data.newPassword);
  if (!result.ok) return failed(result);
  // Every session ended with the old password, including this one; this device signs straight back in.
  await startSession(userId);
  return { fieldErrors: {}, saved: (previous.saved ?? 0) + 1 };
}

export async function deleteAccountAction(_previous: AccountFormState, formData: FormData): Promise<AccountFormState> {
  const { userId } = await requireOwner();
  const parsed = deleteAccountSchema.safeParse({ currentPassword: formData.get("deleteCurrentPassword") });
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error) };
  const blocked = await limited(userId);
  if (blocked) return blocked;

  const deps = { accounts: getRepositories().accounts, hasher: scryptHasher, storage: getImageStorage() };
  const result = await deleteAccount(deps, userId, parsed.data.currentPassword);
  if (!result.ok) return failed(result);
  // The session row went with the user; this only clears the cookie.
  await endSession();
  redirect("/");
}

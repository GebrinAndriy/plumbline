"use server";

import { randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { getRepositories } from "@/db/get-repositories";
import { normalizeEmail, type AccountRepository } from "@/domain/auth/account";
import { signIn } from "@/domain/auth/sign-in";
import { confirmEmailChange } from "@/domain/auth/email-change";
import { confirmSignUp, requestSignUp } from "@/domain/auth/sign-up";
import { signInCounter } from "@/domain/auth/trusted-device";
import { RATE_LIMITS, retryMessage } from "@/domain/rate-limit/rate-limit";
import { endSession, startSession } from "@/lib/auth/current-owner";
import { appOrigin } from "@/lib/app-origin";
import { scryptHasher } from "@/lib/auth/scrypt-hasher";
import { generateSecretToken, hashSecretToken } from "@/lib/auth/secret-token";
import { presentedDevice } from "@/lib/auth/trusted-device-cookie";
import { sendEmail } from "@/lib/email/send-email";
import { emailChangedNotice } from "@/lib/email/email-change-emails";
import { signUpEmail } from "@/lib/email/sign-up-emails";
import { toFieldErrors, type FieldErrors } from "@/lib/field-errors";
import { limitByIp, limitBySubject } from "@/lib/rate-limit/rate-limiter";
import { signInSchema, signUpSchema } from "./auth-schemas";

export type AuthFormState = { fieldErrors: FieldErrors; message?: string };

const fieldsOf = (formData: FormData, names: string[]) =>
  Object.fromEntries(names.map((name) => [name, formData.get(name) ?? undefined]));

export type SignUpFormState = AuthFormState & { sentTo?: string };

export async function signUpAction(_previous: SignUpFormState, formData: FormData): Promise<SignUpFormState> {
  const parsed = signUpSchema.safeParse(
    fieldsOf(formData, ["email", "password", "businessName", "slug"]),
  );
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error) };

  const byIp = await limitByIp(RATE_LIMITS.signUpByIp);
  const limit = byIp.allowed ? await limitBySubject(RATE_LIMITS.signUpByEmail, normalizeEmail(parsed.data.email)) : byIp;
  if (!limit.allowed) return { fieldErrors: {}, message: retryMessage(limit.retryAfterMs) };

  const { accounts, pendingSignUps } = getRepositories();
  const result = await requestSignUp(
    { accounts, pending: pendingSignUps, hasher: scryptHasher, generateToken: generateSecretToken, hashToken: hashSecretToken },
    parsed.data,
    new Date(),
  );
  if (!result.ok) return { fieldErrors: { [result.field]: result.message } };

  // Sent after the response, so its timing does not tell which emails already have an account.
  after(async () => {
    try {
      await sendEmail(signUpEmail(result.email, await appOrigin()));
    } catch (error) {
      console.error("Sign-up email was not sent:", error instanceof Error ? error.message : error);
    }
  });
  return { fieldErrors: {}, sentTo: parsed.data.email };
}

export type ConfirmFormState = { failed?: "invalid" | "email_taken" };

export async function confirmSignUpAction(token: string): Promise<ConfirmFormState> {
  const { accounts, pendingSignUps } = getRepositories();
  const result = await confirmSignUp(
    { accounts, pending: pendingSignUps, hashToken: hashSecretToken, slugSuffix: () => randomBytes(2).toString("hex") },
    token,
    new Date(),
  );
  if (!result.ok) return { failed: result.reason };
  await startSession(result.userId);
  redirect("/dashboard");
}

export type EmailChangeFormState = { done?: boolean; failed?: "invalid" | "email_taken" };

export async function confirmEmailChangeAction(token: string): Promise<EmailChangeFormState> {
  const { accounts, emailChanges } = getRepositories();
  const result = await confirmEmailChange({ accounts, changes: emailChanges, hashToken: hashSecretToken }, token, new Date());
  if (!result.ok) return { failed: result.reason };

  // Every session ended with the change, as after a password change; this device signs straight back in.
  await startSession(result.userId);
  after(async () => {
    try {
      await sendEmail(emailChangedNotice(result.oldEmail, result.newEmail, await appOrigin()));
    } catch (error) {
      console.error("Email changed notice was not sent:", error instanceof Error ? error.message : error);
    }
  });
  return { done: true };
}

export async function signInAction(_previous: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const parsed = signInSchema.safeParse(fieldsOf(formData, ["email", "password"]));
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error) };

  // Before scrypt, so blocked attempts stay cheap; the email limit covers guesses from many IPs.
  const byIp = await limitByIp(RATE_LIMITS.signInByIp);
  const { accounts } = getRepositories();
  const limit = byIp.allowed ? await limitSignIn(accounts, normalizeEmail(parsed.data.email)) : byIp;
  if (!limit.allowed) return { fieldErrors: {}, message: retryMessage(limit.retryAfterMs) };

  const user = await signIn({ accounts, hasher: scryptHasher }, parsed.data.email, parsed.data.password);
  // One message for both cases, so the form does not reveal which emails are registered.
  if (!user) return { fieldErrors: {}, message: "Wrong email or password" };

  await startSession(user.userId);
  redirect("/dashboard");
}

export async function signOutAction(): Promise<void> {
  await endSession();
  redirect("/");
}

async function limitSignIn(accounts: AccountRepository, email: string) {
  const presented = await presentedDevice();
  // Only a browser with a device cookie needs the account id, so most attempts skip this lookup.
  const accountId = presented?.device ? ((await accounts.findUserByEmail(email))?.id ?? null) : null;
  const { policy, subject } = signInCounter(email, accountId, presented, new Date());
  return limitBySubject(policy, subject);
}

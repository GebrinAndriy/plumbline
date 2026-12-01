import { SIGN_UP_TTL_MS, type SignUpEmail } from "@/domain/auth/sign-up";
import type { EmailMessage } from "./resend";

export function signUpEmail(email: SignUpEmail, origin: string): EmailMessage {
  if (email.kind === "already_registered") {
    return {
      to: email.to,
      subject: "Someone tried to sign up with your email",
      text: [
        "Someone tried to create a Plumbline business with this email, but you already have an account.",
        `If it was you, sign in here: ${origin}/sign-in`,
        `Forgot your password? Set a new one: ${origin}/forgot-password`,
        "If it was not you, ignore this email: nothing has changed and no new account was created.",
      ].join("\n\n"),
    };
  }
  return {
    to: email.to,
    subject: "Confirm your email for Plumbline",
    text: [
      "Thanks for signing up to Plumbline.",
      `Confirm your email to create your business (the link works once, for ${SIGN_UP_TTL_MS / 3_600_000} hours):`,
      `${origin}/confirm-email?token=${email.token}`,
      "If it was not you, ignore this email: without the link no account is created.",
    ].join("\n\n"),
  };
}

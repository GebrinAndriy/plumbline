import { EMAIL_CHANGE_TTL_MS, type EmailChangeEmails } from "@/domain/auth/email-change";
import type { EmailMessage } from "./resend";

export function emailChangeEmails({ notice, link }: EmailChangeEmails, origin: string): EmailMessage[] {
  const toOld: EmailMessage = {
    to: notice.to,
    subject: "Your Plumbline sign-in email is being changed",
    text: [
      `Someone signed in to your Plumbline account asked to change its email to ${notice.newEmail}.`,
      "Nothing changes until that address confirms it.",
      `If it was not you, change your password now, which signs out every device: ${origin}/forgot-password`,
    ].join("\n\n"),
  };
  const toNew: EmailMessage =
    link.kind === "confirm"
      ? {
          to: link.to,
          subject: "Confirm your new email for Plumbline",
          text: [
            "Confirm this address as the email you sign in to Plumbline with.",
            `The link works once, for ${EMAIL_CHANGE_TTL_MS / 60_000} minutes:`,
            `${origin}/confirm-email-change?token=${link.token}`,
            "If it was not you, ignore this email: nothing changes without the link.",
          ].join("\n\n"),
        }
      : {
          to: link.to,
          subject: "Someone tried to use your email on Plumbline",
          text: [
            "Someone asked to move another Plumbline account to this email, but you already sign in with it.",
            "Nothing has changed. If you were trying to merge accounts, sign in with this email instead.",
          ].join("\n\n"),
        };
  return [toOld, toNew];
}

// Sent after the change: the old address can no longer reset the password, so it points to the contact.
export function emailChangedNotice(oldEmail: string, newEmail: string, origin: string): EmailMessage {
  return {
    to: oldEmail,
    subject: "Your Plumbline sign-in email was changed",
    text: [
      `Your Plumbline account now signs in with ${newEmail}, and every device was signed out.`,
      "This address can no longer sign in or reset the password.",
      `If it was not you, write to us straight away; the contact is on ${origin}/privacy`,
    ].join("\n\n"),
  };
}

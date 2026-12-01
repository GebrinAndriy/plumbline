import "server-only";
import { sendWithResend, type EmailMessage } from "./resend";

export async function sendEmail(message: EmailMessage): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  // RESEND_API_URL only for the end-to-end test, which catches emails on a local server.
  if (apiKey && from) return sendWithResend(apiKey, from, message, fetch, process.env.RESEND_API_URL || undefined);

  // Never in production: the message holds a sign-in link, and server logs are not private.
  if (process.env.NODE_ENV === "production") {
    throw new Error("RESEND_API_KEY and EMAIL_FROM are required to send email");
  }
  console.info(`[email to ${message.to}] ${message.subject}\n${message.text}`);
}

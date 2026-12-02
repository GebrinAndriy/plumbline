import { describe, expect, it } from "vitest";
import { emailChangeEmails, emailChangedNotice } from "./email-change-emails";

const ORIGIN = "https://plumbline.test";
const notice = { to: "owner@example.com", newEmail: "new@example.com" };

describe("emailChangeEmails", () => {
  it("warns the old address and sends the new one the link", () => {
    const [toOld, toNew] = emailChangeEmails({ notice, link: { kind: "confirm", to: "new@example.com", token: "abc" } }, ORIGIN);

    expect(toOld.to).toBe("owner@example.com");
    expect(toOld.text).toContain("new@example.com");
    expect(toOld.text).toContain("https://plumbline.test/forgot-password");
    expect(toOld.text).not.toContain("token=");
    expect(toNew).toMatchObject({ to: "new@example.com", subject: "Confirm your new email for Plumbline" });
    expect(toNew.text).toContain("https://plumbline.test/confirm-email-change?token=abc");
  });

  it("sends an address that already has an account a note without a link", () => {
    const [, toNew] = emailChangeEmails({ notice, link: { kind: "in_use", to: "new@example.com" } }, ORIGIN);

    expect(toNew.subject).toBe("Someone tried to use your email on Plumbline");
    expect(toNew.text).not.toContain("token=");
  });

  it("tells the old address the change is done and where to turn, since it can no longer reset the password", () => {
    const message = emailChangedNotice("owner@example.com", "new@example.com", ORIGIN);

    expect(message).toMatchObject({ to: "owner@example.com", subject: "Your Plumbline sign-in email was changed" });
    expect(message.text).toContain("new@example.com");
    expect(message.text).toContain("every device was signed out");
    expect(message.text).toContain("https://plumbline.test/privacy");
  });
});

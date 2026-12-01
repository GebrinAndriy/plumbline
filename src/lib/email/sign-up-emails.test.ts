import { describe, expect, it } from "vitest";
import { signUpEmail } from "./sign-up-emails";

const ORIGIN = "https://plumbline.test";

describe("signUpEmail", () => {
  it("sends a new address the link that creates the business", () => {
    const message = signUpEmail({ kind: "confirm", to: "owner@example.com", token: "abc" }, ORIGIN);
    expect(message).toMatchObject({ to: "owner@example.com", subject: "Confirm your email for Plumbline" });
    expect(message.text).toContain("https://plumbline.test/confirm-email?token=abc");
    expect(message.text).toContain("24 hours");
  });

  it("tells a registered owner someone tried their email, with no link that creates anything", () => {
    const message = signUpEmail({ kind: "already_registered", to: "owner@example.com" }, ORIGIN);
    expect(message.subject).toBe("Someone tried to sign up with your email");
    expect(message.text).toContain("https://plumbline.test/sign-in");
    expect(message.text).toContain("https://plumbline.test/forgot-password");
    expect(message.text).not.toContain("token=");
  });
});

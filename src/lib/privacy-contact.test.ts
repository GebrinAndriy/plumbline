import { describe, expect, it } from "vitest";
import { privacyContact } from "./privacy-contact";

describe("privacyContact", () => {
  it("reads the operator and email of this deployment, trimmed", () => {
    expect(privacyContact({ PRIVACY_OPERATOR_NAME: " Plumbline Ltd ", PRIVACY_CONTACT_EMAIL: "privacy@plumbline.test" })).toEqual({
      operator: "Plumbline Ltd",
      email: "privacy@plumbline.test",
    });
  });

  it("treats missing or blank values as not set", () => {
    expect(privacyContact({ PRIVACY_OPERATOR_NAME: "  " })).toEqual({ operator: null, email: null });
  });
});

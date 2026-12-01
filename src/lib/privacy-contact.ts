// Who answers privacy requests; set per deployment, so no personal details live in the code.
export type PrivacyContact = { operator: string | null; email: string | null };

export function privacyContact(env: Partial<Record<string, string>> = process.env): PrivacyContact {
  return {
    operator: env.PRIVACY_OPERATOR_NAME?.trim() || null,
    email: env.PRIVACY_CONTACT_EMAIL?.trim() || null,
  };
}

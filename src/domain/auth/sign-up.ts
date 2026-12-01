import {
  EmailTakenError,
  SlugTakenError,
  normalizeEmail,
  type AccountRepository,
  type PasswordHasher,
} from "./account";

export type SignUpInput = {
  email: string;
  password: string;
  businessName: string;
  slug: string;
};

export type PendingSignUp = { email: string; passwordHash: string; businessName: string; slug: string };

export interface PendingSignUpRepository {
  save(signUp: PendingSignUp & { tokenHash: string; expiresAt: Date }): Promise<void>;
  /** Deletes the sign-up and returns it, or null if the link is unknown, used or expired. */
  consume(tokenHash: string, now: Date): Promise<PendingSignUp | null>;
  deleteExpired(now: Date): Promise<number>;
}

export const SIGN_UP_TTL_MS = 24 * 60 * 60_000;

type TokenDeps = { generateToken: () => string; hashToken: (token: string) => string };

// What to email: a confirmation link, or a note to an owner whose address someone tried to register.
export type SignUpEmail = { kind: "confirm"; to: string; token: string } | { kind: "already_registered"; to: string };

export type SignUpRequestResult = { ok: true; email: SignUpEmail } | { ok: false; field: "slug"; message: string };

type RequestDeps = TokenDeps & {
  accounts: Pick<AccountRepository, "findUserByEmail" | "isSlugTaken">;
  pending: Pick<PendingSignUpRepository, "save">;
  hasher: Pick<PasswordHasher, "hash">;
};

// No account exists until the link in the email is opened, so nobody can sign up with an address they
// cannot read. The answer is the same whether or not the email is registered; only the email differs.
export async function requestSignUp(
  { accounts, pending, hasher, generateToken, hashToken }: RequestDeps,
  input: SignUpInput,
  now: Date,
): Promise<SignUpRequestResult> {
  // Page addresses are public, so saying one is taken reveals nothing.
  if (await accounts.isSlugTaken(input.slug)) return { ok: false, field: "slug", message: new SlugTakenError().message };

  const email = normalizeEmail(input.email);
  // Hashed in both cases, so the response time does not tell a registered email apart.
  const passwordHash = await hasher.hash(input.password);
  if (await accounts.findUserByEmail(email)) return { ok: true, email: { kind: "already_registered", to: email } };

  const token = generateToken();
  await pending.save({
    email,
    passwordHash,
    businessName: input.businessName,
    slug: input.slug,
    tokenHash: hashToken(token),
    expiresAt: new Date(now.getTime() + SIGN_UP_TTL_MS),
  });
  return { ok: true, email: { kind: "confirm", to: email, token } };
}

export type ConfirmSignUpResult = { ok: true; userId: string; slug: string } | { ok: false; reason: "invalid" | "email_taken" };

type ConfirmDeps = Pick<TokenDeps, "hashToken"> & {
  accounts: Pick<AccountRepository, "createOwner">;
  pending: Pick<PendingSignUpRepository, "consume">;
  // A short random ending for an address another business took while the email was unread.
  slugSuffix: () => string;
};

const MAX_SLUG_LENGTH = 40;

export async function confirmSignUp(
  { accounts, pending, hashToken, slugSuffix }: ConfirmDeps,
  token: string,
  now: Date,
): Promise<ConfirmSignUpResult> {
  const signUp = await pending.consume(hashToken(token), now);
  if (!signUp) return { ok: false, reason: "invalid" };

  const { email, passwordHash, businessName: name } = signUp;
  for (const slug of [signUp.slug, withSuffix(signUp.slug, slugSuffix())]) {
    try {
      const { userId } = await accounts.createOwner({ email, passwordHash, business: { slug, name } });
      return { ok: true, userId, slug };
    } catch (error) {
      if (error instanceof EmailTakenError) return { ok: false, reason: "email_taken" };
      if (!(error instanceof SlugTakenError)) throw error;
    }
  }
  throw new SlugTakenError();
}

function withSuffix(slug: string, suffix: string): string {
  return `${slug.slice(0, MAX_SLUG_LENGTH - suffix.length - 1)}-${suffix}`;
}

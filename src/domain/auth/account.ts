import type { Business } from "../catalog/catalog";

export type UserCredentials = { id: string; email: string; passwordHash: string };

export type NewOwner = {
  email: string;
  passwordHash: string;
  business: { slug: string; name: string };
};

export class EmailTakenError extends Error {
  constructor() {
    super("An account with this email already exists");
    this.name = "EmailTakenError";
  }
}

export class SlugTakenError extends Error {
  constructor() {
    super("This address is already taken");
    this.name = "SlugTakenError";
  }
}

export interface AccountRepository {
  findUserByEmail(email: string): Promise<UserCredentials | null>;
  findUserById(userId: string): Promise<UserCredentials | null>;
  /**
   * Like a password change, also ends every session and forgets every trusted browser, and cancels a
   * password reset link, which went to the old address. Throws EmailTakenError when another account uses the email.
   */
  changeEmail(userId: string, email: string): Promise<void>;
  /** True when a business uses the address now or used it before (old addresses stay reserved). */
  isSlugTaken(slug: string): Promise<boolean>;
  /** Creates the user and their business atomically; throws EmailTakenError or SlugTakenError. */
  createOwner(owner: NewOwner): Promise<{ userId: string }>;
  findOwnedBusiness(userId: string): Promise<Business | null>;
  /**
   * Deletes the user and every business they own, with all of its services and requests. Returns the
   * photo URLs those businesses used, so their files can be removed from storage afterwards.
   */
  deleteOwner(userId: string): Promise<{ photos: string[] }>;
  /** Also ends every session and forgets every trusted browser, so a stolen session or device stops working. */
  changePassword(userId: string, passwordHash: string): Promise<void>;
}

export interface PasswordHasher {
  hash(password: string): Promise<string>;
  /** With a null hash it still does the same work and returns false, so timing does not reveal unknown emails. */
  verify(password: string, hash: string | null): Promise<boolean>;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

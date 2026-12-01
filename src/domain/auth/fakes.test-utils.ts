import {
  EmailTakenError,
  SlugTakenError,
  type AccountRepository,
  type NewOwner,
  type PasswordHasher,
} from "./account";

export function fakeHasher(): PasswordHasher & { verifyCalls: number } {
  const hasher = {
    verifyCalls: 0,
    hash: async (password: string) => `hashed:${password}`,
    verify: async (password: string, hash: string | null) => {
      hasher.verifyCalls++;
      return hash === `hashed:${password}`;
    },
  };
  return hasher;
}

export function fakeAccounts(): AccountRepository & { owners: NewOwner[] } {
  const owners: NewOwner[] = [];
  return {
    owners,
    async findUserByEmail(email) {
      const index = owners.findIndex((o) => o.email === email);
      return index === -1 ? null : { id: `user-${index + 1}`, ...owners[index] };
    },
    isSlugTaken: async (slug) => owners.some((o) => o.business.slug === slug),
    async createOwner(owner) {
      if (owners.some((o) => o.email === owner.email)) throw new EmailTakenError();
      if (owners.some((o) => o.business.slug === owner.business.slug)) throw new SlugTakenError();
      owners.push(owner);
      return { userId: `user-${owners.length}` };
    },
    async findUserById(userId) {
      const index = Number(userId.replace("user-", "")) - 1;
      return owners[index] ? { id: userId, ...owners[index] } : null;
    },
    async changeEmail(userId, email) {
      const index = Number(userId.replace("user-", "")) - 1;
      if (owners.some((o, i) => o.email === email && i !== index)) throw new EmailTakenError();
      owners[index] = { ...owners[index], email };
    },
    findOwnedBusiness: async () => null,
    async deleteOwner(userId) {
      const index = Number(userId.replace("user-", "")) - 1;
      // Keeps positions stable so other fake ids still match; a deleted owner is an empty slot.
      if (owners[index]) owners[index] = { email: "", passwordHash: "", business: { slug: "", name: "" } };
      return { photos: ["https://blob.test/logo.png"] };
    },
    async changePassword(userId, passwordHash) {
      const index = Number(userId.replace("user-", "")) - 1;
      owners[index] = { ...owners[index], passwordHash };
    },
  };
}

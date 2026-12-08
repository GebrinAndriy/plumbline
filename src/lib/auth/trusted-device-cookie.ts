import "server-only";
import { cookies } from "next/headers";
import { getRepositories } from "@/db/get-repositories";
import { trustedDeviceExpiry, type TrustedDevice } from "@/domain/auth/trusted-device";
import { generateSecretToken, hashSecretToken } from "./secret-token";

// Outlives sign-out on purpose: it is what lets this browser sign in while strangers have used up the email limit.
const DEVICE_COOKIE = "qf_device";

export async function presentedDevice(): Promise<{ tokenHash: string; device: TrustedDevice | null } | null> {
  const token = (await cookies()).get(DEVICE_COOKIE)?.value;
  if (!token) return null;
  const tokenHash = hashSecretToken(token);
  return { tokenHash, device: await getRepositories().trustedDevices.find(tokenHash) };
}

// A new token on every sign-in, so a copied cookie stops working once the owner signs in again.
export async function trustThisDevice(userId: string): Promise<void> {
  const cookieStore = await cookies();
  const previous = cookieStore.get(DEVICE_COOKIE)?.value;
  const { trustedDevices } = getRepositories();
  if (previous) await trustedDevices.delete(hashSecretToken(previous));

  const token = generateSecretToken();
  const expiresAt = trustedDeviceExpiry(new Date());
  await trustedDevices.create(hashSecretToken(token), { userId, expiresAt });
  cookieStore.set(DEVICE_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

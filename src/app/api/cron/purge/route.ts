import { getRepositories } from "@/db/get-repositories";
import { purgeExpired } from "@/domain/maintenance/purge-expired";
import { isAuthorizedCron } from "@/lib/cron/cron-auth";

export async function GET(request: Request) {
  if (!isAuthorizedCron(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { sessions, trustedDevices, passwordResets, pendingSignUps, emailChanges, telegramLinks, rateLimits, leads } = getRepositories();
  const deleted = await purgeExpired(
    { sessions, trustedDevices, passwordResets, pendingSignUps, emailChanges, telegramLinks, rateLimits, leads },
    new Date(),
  );
  return Response.json({ deleted });
}
